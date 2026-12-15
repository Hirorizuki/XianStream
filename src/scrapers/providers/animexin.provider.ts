import * as cheerio from "cheerio";
import {
  CatalogMode,
  DonghuaScraperProvider,
  ScrapedCatalogItem,
  ScrapedDonghuaDetail,
  ScrapedDownloadGroup,
  ScrapedEpisodeItem,
  ScrapedEpisodeStream,
  ScrapedScheduleGroup,
  ScrapedStreamSource,
} from "../types";
import { cleanText, fetchHtml, generateSlug, normalizeUrl } from "../utils";

function getBaseUrl(): string {
  return (process.env.ANIMEXIN_BASE_URL || "https://animexin.dev").replace(/\/+$/, "");
}

function isMovieContent(title: string, url: string, type = ""): boolean {
  return (
    /^movie$/i.test(type.trim()) ||
    /\bmovie\b/i.test(title) ||
    /-movie(?:-|$)/i.test(url)
  );
}

function splitTitleAndEpisode(
  rawTitle: string,
  rawEpBadge: string,
  href: string,
  type = ""
) {
  let title = rawTitle;
  let epBadge = rawEpBadge;
  const movieFlag = isMovieContent(rawTitle, href, type);

  // 1. Cek pola "Judul Donghua Episode 46 [254]" atau "Judul Donghua Ep 204"
  const epMatch = title.match(/\bEp(?:isode)?\.?\s+(\d+(?:\.\d+)?)/i);
  if (epMatch) {
    if (!epBadge || /^(ongoing|completed)$/i.test(epBadge)) {
      epBadge = `Episode ${epMatch[1].trim()}`;
    }
    title = title.slice(0, epMatch.index).trim();
  } else {
    // 2. Cek pola angka sebelum "Indonesia, English Sub" (abaikan angka tahun 2020-2039)
    const numBeforeSub = title.match(
      /\s+(\d+(?:\.\d+)?)(?:\s*\[\d+\])?\s+(?:Indonesia|English|Sub|Subtitle)\b/i
    );
    if (numBeforeSub && !/^20[2-3]\d$/.test(numBeforeSub[1])) {
      if (!epBadge || /^(ongoing|completed)$/i.test(epBadge)) {
        epBadge = `Episode ${numBeforeSub[1].trim()}`;
      }
      title = title.slice(0, numBeforeSub.index).trim();
    } else if (!epBadge || /^(ongoing|completed)$/i.test(epBadge)) {
      // 3. Fallback ambil nomor episode dari URL (-episode-204- atau -ep-204-)
      const urlEpMatch = href.match(/-ep(?:isode)?-(\d+(?:-\d+)?)/i);
      if (urlEpMatch) {
        epBadge = `Episode ${urlEpMatch[1].replace("-", ".")}`;
      } else if (movieFlag) {
        epBadge = "Movie";
      }
    }
  }

  // Jika terdeteksi Movie dan badge-nya terbaca ratusan/ribuan (misal tahun 2026), kunci ke Movie
  if (movieFlag) {
    const badgeNum = parseFloat((epBadge.match(/\d+(?:\.\d+)?/) || ["1"])[0]);
    if (badgeNum > 20 || !epBadge) {
      epBadge = "Movie";
    }
  }

  // Rapikan jika epBadge dari .epx masih memakai "Ep 204" atau mengandung [254]
  if (epBadge) {
    epBadge = epBadge
      .replace(/\s*\[\d+\]/g, "")
      .replace(/^ep\.?\s+/i, "Episode ")
      .trim();
  }

  // Bersihkan embel-embel subtitle jika masih tersisa di judul
  title = title
    .replace(/\b(Indonesia|English|Sub|Subtitle).*$/i, "")
    .replace(/[-–:|]+$/, "")
    .trim();

  return { title, epBadge };
}

function toSeriesUrl(href: string, base: string): string {
  if (/\/anime\//i.test(href)) return href;
  try {
    const pathname = new URL(href).pathname.replace(/^\/+|\/+$/g, "");
    const cleanSlug = pathname
      .replace(/-ep(?:isode)?-\d+.*$/i, "")
      .replace(/-(?:indonesia|english|sub|subtitle).*$/i, "")
      .replace(/-+$/, "");
    if (cleanSlug) {
      return `${base}/anime/${cleanSlug}/`;
    }
  } catch {
    // abaikan jika URL tidak valid
  }
  return href;
}

export const animexinProvider: DonghuaScraperProvider = {
  name: "AnimeXin",

  isMatchUrl(url: string): boolean {
    return /animexin\./i.test(url);
  },

  async getCatalog(mode: CatalogMode, page = 1): Promise<ScrapedCatalogItem[]> {
    const base = getBaseUrl();
    const path =
      mode === "popular"
        ? page > 1
          ? `/anime/page/${page}/?order=popular`
          : `/anime/?order=popular`
        : mode === "movie"
        ? page > 1
          ? `/anime/page/${page}/?type=movie`
          : `/anime/?type=movie`
        : mode === "completed"
        ? page > 1
          ? `/anime/page/${page}/?status=completed`
          : `/anime/?status=completed`
        : page > 1
        ? `/page/${page}/`
        : `/`;

    const html = await fetchHtml(`${base}${path}`, 600);
    const $ = cheerio.load(html);
    const list: ScrapedCatalogItem[] = [];
    const seen = new Set<string>();

    const container =
      mode === "ongoing" && $(".listupd").length > 1
        ? $(".listupd").eq(1)
        : $(".listupd").first();

    container.find(".bs .bsx a").each((_, el) => {
      const href = normalizeUrl($(el).attr("href"), base);
      if (!href || seen.has(href)) return;
      seen.add(href);

      const rawTitle = cleanText(
        $(el).attr("title") ||
          $(el).find(".tt").clone().children().remove().end().text()
      );
      const cover = normalizeUrl(
        $(el).find("img").attr("src") || $(el).find("img").attr("data-src"),
        base
      );
      const rawType =
        cleanText($(el).find(".typez").text()) ||
        (mode === "movie" ? "Movie" : "ONA");
      const rawEpBadge = cleanText($(el).find(".epx").text());

      const { title, epBadge } = splitTitleAndEpisode(rawTitle, rawEpBadge, href, rawType);
      const isMovie =
        mode === "movie" ||
        isMovieContent(rawTitle, href, rawType) ||
        /^movie$/i.test(epBadge);

      const finalType = isMovie ? "Movie" : rawType;
      const finalBadge = isMovie
        ? "Movie"
        : mode === "completed" && !epBadge
        ? "Completed"
        : epBadge;

      const seriesUrl = toSeriesUrl(href, base);

      if (title) {
        list.push({
          title,
          slug: generateSlug(title),
          url: seriesUrl,
          cover,
          type: finalType,
          epBadge: finalBadge,
          source: "AnimeXin",
        });
      }
    });

    return list;
  },

  async search(query: string): Promise<ScrapedCatalogItem[]> {
    const base = getBaseUrl();
    const html = await fetchHtml(`${base}/?s=${encodeURIComponent(query)}`, 600);
    const $ = cheerio.load(html);
    const results: ScrapedCatalogItem[] = [];
    const seen = new Set<string>();

    $(".listupd .bs .bsx a").each((_, el) => {
      const href = normalizeUrl($(el).attr("href"), base);
      if (!href || seen.has(href)) return;
      seen.add(href);

      const rawTitle = cleanText(
        $(el).attr("title") ||
          $(el).find(".tt").clone().children().remove().end().text() ||
          $(el).find("h2").text()
      );
      const cover = normalizeUrl(
        $(el).find("img").attr("src") || $(el).find("img").attr("data-src"),
        base
      );
      const rawType = cleanText($(el).find(".typez").text()) || "ONA";
      const rawEpBadge = cleanText($(el).find(".epx").text());

      const { title, epBadge } = splitTitleAndEpisode(rawTitle, rawEpBadge, href, rawType);
      const isMovie = isMovieContent(rawTitle, href, rawType) || /^movie$/i.test(epBadge);

      const finalType = isMovie ? "Movie" : rawType;
      const finalBadge = isMovie ? "Movie" : epBadge;
      const seriesUrl = toSeriesUrl(href, base);

      if (title) {
        results.push({
          title,
          slug: generateSlug(title),
          url: seriesUrl,
          cover,
          type: finalType,
          epBadge: finalBadge,
          source: "AnimeXin",
        });
      }
    });

    return results;
  },

  async getSchedule(): Promise<ScrapedScheduleGroup[]> {
    const base = getBaseUrl();
    const html = await fetchHtml(`${base}/schedule/`, 1800);
    const $ = cheerio.load(html);
    const schedule: ScrapedScheduleGroup[] = [];

    $(".bixbox").each((_, box) => {
      const dayRaw = $(box).find(".releases h3, h3").first().text().trim();
      if (
        !dayRaw ||
        !/monday|tuesday|wednesday|thursday|friday|saturday|sunday/i.test(dayRaw)
      ) {
        return;
      }

      const items: ScrapedScheduleGroup["items"] = [];
      $(box)
        .find(".bs .bsx a")
        .each((__, a) => {
          const href = normalizeUrl($(a).attr("href"), base);
          const title = cleanText(
            $(a).attr("title") ||
              $(a).find(".tt").clone().children().remove().end().text()
          );
          const cover = normalizeUrl(
            $(a).find("img").attr("src") || $(a).find("img").attr("data-src"),
            base
          );
          if (title && href) {
            items.push({
              title,
              slug: generateSlug(title),
              url: href,
              cover,
            });
          }
        });

      if (items.length > 0) {
        schedule.push({ day: cleanText(dayRaw), items });
      }
    });

    return schedule;
  },

  async getDetail(url: string): Promise<ScrapedDonghuaDetail> {
    let origin = getBaseUrl();
    try {
      origin = new URL(url).origin;
    } catch {
      url = normalizeUrl(url, origin);
    }

    let html = await fetchHtml(url, 300);
    let $ = cheerio.load(html);

    // Jika URL yang masuk adalah halaman episode (bukan /anime/...), cari link induk seri terlebih dahulu
    if (!/\/anime\//i.test(url)) {
      const parentSeriesUrl = normalizeUrl(
        $(
          ".naveps .nvsc a, .ts-breadcrumb a[href*='/anime/'], .single-info .infox h2 a, a:contains('All Episodes')"
        )
          .first()
          .attr("href"),
        origin
      );

      if (parentSeriesUrl && /\/anime\//i.test(parentSeriesUrl)) {
        url = parentSeriesUrl;
        html = await fetchHtml(url, 300);
        $ = cheerio.load(html);
      }
    }

    const rawTitle = cleanText($("h1.entry-title").text()) || "Tanpa Judul";
    const title = rawTitle
      .replace(/\bEp(?:isode)?\.?\s+\d+.*$/i, "")
      .replace(/\b(Indonesia|English|Sub|Subtitle).*$/i, "")
      .replace(/[-–:|]+$/, "")
      .trim();

    const altTitle = cleanText($(".alter").text());
    const cover = normalizeUrl(
      $(".thumb img").attr("src") || $(".thumb img").attr("data-src"),
      origin
    );
    const ratingRaw = cleanText($(".rating strong").text().replace(/rating/i, ""));
    const rating = parseFloat(ratingRaw) || 0;

    const info: Record<string, string> = {};
    $(".spe span").each((_, el) => {
      const raw = cleanText($(el).text());
      const idx = raw.indexOf(":");
      if (idx > 0) {
        const k = raw.slice(0, idx).trim();
        const v = raw.slice(idx + 1).trim();
        if (k && v) info[k] = v;
      }
    });

    const genres = $(".genxed a")
      .map((_, el) => cleanText($(el).text()))
      .get()
      .filter(Boolean);

    const synopsis = cleanText(
      $(".entry-content[itemprop='description'], .synp .entry-content")
        .text()
        .replace(/^English\s*/i, "")
    );

    const movieFlag = isMovieContent(title, url, info["Type"] || "");

    const parseEpisodesFromDoc = (doc: cheerio.CheerioAPI): ScrapedEpisodeItem[] => {
      const list: ScrapedEpisodeItem[] = [];
      const seenEp = new Set<string>();

      doc(
        ".eplister ul li a, .episodelist ul li a, #singlepisode .episodelist li a, #episode_list li a"
      ).each((_, el) => {
        const epUrl = normalizeUrl(doc(el).attr("href"), origin);
        if (!epUrl || epUrl === "#" || seenEp.has(epUrl)) return;
        seenEp.add(epUrl);

        const rawNum = cleanText(doc(el).find(".epl-num").text()).replace(
          /\s*\[\d+\]/g,
          ""
        );
        const epTitle = cleanText(
          doc(el).find(".epl-title, .playinfo h4, .playinfo span").first().text() ||
            doc(el).text()
        );

        const titleEpMatch = epTitle.match(/\bEp(?:isode)?\.?\s+(\d+(?:\.\d+)?)/i);
        const urlEpMatch = epUrl.match(/-ep(?:isode)?-(\d+(?:-\d+)?)/i);
        const fallbackNumMatch = rawNum.match(/\d+(?:\.\d+)?/);
        const validFallback =
          fallbackNumMatch && !/^20[2-3]\d$/.test(fallbackNumMatch[0])
            ? fallbackNumMatch[0]
            : null;

        const epNumStr = titleEpMatch
          ? titleEpMatch[1]
          : urlEpMatch
          ? urlEpMatch[1].replace("-", ".")
          : validFallback
          ? validFallback
          : String(list.length + 1);

        const parsedNum = parseFloat(epNumStr) || list.length + 1;
        const displayNum = epNumStr;

        list.push({
          num: displayNum,
          episodeNumber: parsedNum,
          slug: `episode-${displayNum.replace(".", "-")}`,
          title: epTitle || `Episode ${displayNum}`,
          date: cleanText(doc(el).find(".epl-date").text()),
          url: epUrl,
        });
      });

      return list;
    };

    let episodes = parseEpisodesFromDoc($);

    // Fallback: Jika halaman /anime/... hasil tebakan slug masih 0 episode,
    // cari via endpoint search AnimeXin lalu ambil dari link induk seri atau playlist post-nya
    if (episodes.length === 0 && title && title !== "Tanpa Judul") {
      try {
        const searchHtml = await fetchHtml(
          `${origin}/?s=${encodeURIComponent(title)}`,
          300
        );
        const $search = cheerio.load(searchHtml);
        const firstPostUrl = normalizeUrl(
          $search(".listupd .bs .bsx a").first().attr("href"),
          origin
        );

        if (firstPostUrl && firstPostUrl !== url) {
          const postHtml = await fetchHtml(firstPostUrl, 300);
          const $post = cheerio.load(postHtml);

          const realSeriesUrl = normalizeUrl(
            $post(
              ".naveps .nvsc a, .ts-breadcrumb a[href*='/anime/'], .single-info .infox h2 a"
            )
              .first()
              .attr("href"),
            origin
          );

          if (realSeriesUrl && realSeriesUrl !== url) {
            html = await fetchHtml(realSeriesUrl, 300);
            $ = cheerio.load(html);
            episodes = parseEpisodesFromDoc($);
          }

          if (episodes.length === 0) {
            episodes = parseEpisodesFromDoc($post);
          }
        }
      } catch {
        // abaikan jika fallback gagal
      }
    }

    // Jika ini adalah Movie/Single Video yang hanya punya 1 item tapi angkanya terbaca ratusan/tahun,
    // paksa menjadi Episode 1 agar rapi seperti Movie
    if (episodes.length === 1 && (movieFlag || episodes[0].episodeNumber > 500)) {
      episodes[0] = {
        ...episodes[0],
        num: "1",
        episodeNumber: 1,
        slug: "episode-1",
        title: movieFlag ? `${title} (Movie)` : episodes[0].title,
      };
    }

    if (episodes.length === 0 && $("#embed_holder iframe, .player-embed iframe").length > 0) {
      episodes.push({
        num: "1",
        episodeNumber: 1,
        slug: "episode-1",
        title: movieFlag ? `${title} (Movie)` : `${title} (Full)`,
        date: "",
        url,
      });
    }

    return {
      source: "AnimeXin",
      url,
      slug: generateSlug(title),
      title,
      altTitle,
      cover,
      rating,
      info,
      genres,
      synopsis,
      episodes,
    };
  },

  async getEpisode(url: string): Promise<ScrapedEpisodeStream> {
    let origin = getBaseUrl();
    try {
      origin = new URL(url).origin;
    } catch {
      url = normalizeUrl(url, origin);
    }

    const html = await fetchHtml(url, 600);
    const $ = cheerio.load(html);
    const title = cleanText($("h1.entry-title").text()) || "Episode Donghua";

    const streams: ScrapedStreamSource[] = [];
    const seenUrl = new Set<string>();

    const defaultIframe = normalizeUrl(
      $("#embed_holder iframe, .player-embed iframe").first().attr("src"),
      origin
    );
    if (defaultIframe && !seenUrl.has(defaultIframe)) {
      seenUrl.add(defaultIframe);
      streams.push({
        label: "Main Player",
        url: defaultIframe,
        isHls: /\.m3u8(\?|$)/i.test(defaultIframe),
      });
    }

    $("select.mirror option").each((_, el) => {
      const val = $(el).attr("value")?.trim();
      const label = cleanText($(el).text());
      if (!val) return;

      let decoded = "";
      try {
        decoded = Buffer.from(val, "base64").toString("utf8");
      } catch {
        return;
      }

      const srcMatch = decoded.match(/src=["']([^"']+)["']/i);
      const streamUrl = normalizeUrl(srcMatch?.[1] || "", origin);
      if (streamUrl && !seenUrl.has(streamUrl)) {
        seenUrl.add(streamUrl);
        streams.push({
          label: label || "Mirror",
          url: streamUrl,
          isHls: /\.m3u8(\?|$)/i.test(streamUrl),
        });
      }
    });

    streams.sort((a, b) => {
      const aId = /indo/i.test(a.label) ? 0 : 1;
      const bId = /indo/i.test(b.label) ? 0 : 1;
      return aId - bId;
    });

    const downloads: ScrapedDownloadGroup[] = [];
    $(".mctnx .soraddlx, .dlbox ul li").each((_, box) => {
      const groupHeading = cleanText($(box).find(".sorattlx, strong, h3").first().text());
      if (/membership\s*vip/i.test(groupHeading)) return;

      const items = $(box).find(".soraurlx");

      if (items.length) {
        items.each((__, row) => {
          const res = cleanText($(row).find("strong").first().text());
          const links: { host: string; url: string }[] = [];
          $(row)
            .find("a")
            .each((___, a) => {
              const href = normalizeUrl($(a).attr("href"), origin);
              const host = cleanText($(a).text());
              if (href && host && !/hai\s*bodong|membership\s*vip/i.test(host)) {
                links.push({ host, url: href });
              }
            });
          if (links.length) {
            downloads.push({
              quality: [groupHeading, res].filter(Boolean).join(" — "),
              links,
            });
          }
        });
      }
    });

    const prevUrl = normalizeUrl(
      $(".naveps .nvs a[rel='prev'], .naveps .nvs:first-child a").attr("href"),
      origin
    );
    const nextUrl = normalizeUrl(
      $(".naveps .nvs a[rel='next'], .naveps .nvs:last-child a").attr("href"),
      origin
    );
    const seriesUrl = normalizeUrl($(".naveps .nvsc a").attr("href"), origin);

    return {
      title,
      url,
      streams,
      downloads,
      prevUrl: prevUrl && prevUrl !== url ? prevUrl : "",
      nextUrl: nextUrl && nextUrl !== url ? nextUrl : "",
      seriesUrl,
    };
  },
};
