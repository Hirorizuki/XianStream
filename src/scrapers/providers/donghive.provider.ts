import * as cheerio from "cheerio";
import {
  CatalogMode,
  DonghuaScraperProvider,
  ScrapedCatalogItem,
  ScrapedDonghuaDetail,
  ScrapedDonghuaMetadata,
  ScrapedDownloadGroup,
  ScrapedEpisodeItem,
  ScrapedEpisodeStream,
  ScrapedScheduleGroup,
  ScrapedStreamSource,
} from "../types";
import { cleanText, fetchHtml, generateSlug, normalizeUrl } from "../utils";
import { cleanSynopsisText } from "@/lib/translate";

type CheerioSelection = ReturnType<cheerio.CheerioAPI>;

const DAYS: Record<string, string> = {
  monday: "Monday",
  tuesday: "Tuesday",
  wednesday: "Wednesday",
  thursday: "Thursday",
  friday: "Friday",
  saturday: "Saturday",
  sunday: "Sunday",
};

const EXCLUDED_WIDGET_SELECTORS =
  "#sidebar, .sidebar, #sidebar *, .sidebar *, .series-gen, .series-gen *, .hothome, .hothome *";

function getBaseUrl(): string {
  return (process.env.DONGHIVE_BASE_URL || "https://donghive.vip").replace(/\/+$/, "");
}

function getImageUrl(
  $: cheerio.CheerioAPI,
  element: CheerioSelection,
  origin: string
): string {
  const img = element.find("img").first();
  return (
    normalizeUrl(img.attr("data-src"), origin) ||
    normalizeUrl(img.attr("data-lazy-src"), origin) ||
    normalizeUrl(img.attr("src"), origin)
  );
}

function getTextBySelectors($: cheerio.CheerioAPI, selectors: string[]): string {
  for (const selector of selectors) {
    const value = cleanText($(selector).first().text());
    if (value) return value;
  }
  return "";
}

function getMetaContent($: cheerio.CheerioAPI, selectors: string[]): string {
  for (const selector of selectors) {
    const value = cleanText($(selector).first().attr("content"));
    if (value) return value;
  }
  return "";
}

function extractJsonLd($: cheerio.CheerioAPI): Record<string, unknown>[] {
  const output: Record<string, unknown>[] = [];

  $('script[type="application/ld+json"]').each((_, element) => {
    try {
      const rawJson = $(element).contents().text();
      if (!rawJson) return;
      const parsed = JSON.parse(rawJson);
      if (Array.isArray(parsed)) {
        output.push(...parsed);
      } else if (parsed && typeof parsed === "object") {
        output.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Abaikan JSON-LD yang tidak valid
    }
  });

  return output;
}

function getJsonValue(items: Record<string, unknown>[], keys: string[]): string {
  for (const item of items) {
    for (const key of keys) {
      const value = item?.[key];
      if (typeof value === "string" && cleanText(value)) {
        return cleanText(value);
      }
      if (typeof value === "number") {
        return String(value);
      }
    }
  }
  return "";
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

  const epMatch = title.match(/\bEp(?:isode)?\.?\s+(\d+(?:\.\d+)?)/i);
  if (epMatch) {
    if (!epBadge || /^(ongoing|completed)$/i.test(epBadge)) {
      epBadge = `Episode ${epMatch[1].trim()}`;
    }
    title = title.slice(0, epMatch.index).trim();
  } else {
    const numBeforeSub = title.match(
      /\s+(\d+(?:\.\d+)?)(?:\s*\[\d+\])?\s+(?:Indonesia|English|Sub|Subtitle)\b/i
    );
    if (numBeforeSub && !/^20[2-3]\d$/.test(numBeforeSub[1])) {
      if (!epBadge || /^(ongoing|completed)$/i.test(epBadge)) {
        epBadge = `Episode ${numBeforeSub[1].trim()}`;
      }
      title = title.slice(0, numBeforeSub.index).trim();
    } else if (!epBadge || /^(ongoing|completed)$/i.test(epBadge)) {
      const urlEpMatch = href.match(/-ep(?:isode)?-(\d+(?:-\d+)?)/i);
      if (urlEpMatch) {
        epBadge = `Episode ${urlEpMatch[1].replace("-", ".")}`;
      } else if (movieFlag) {
        epBadge = "Movie";
      }
    }
  }

  if (movieFlag) {
    const badgeNum = parseFloat((epBadge.match(/\d+(?:\.\d+)?/) || ["1"])[0]);
    if (badgeNum > 20 || !epBadge) {
      epBadge = "Movie";
    }
  }

  if (epBadge) {
    epBadge = epBadge
      .replace(/\s*\[\d+\]/g, "")
      .replace(/^ep\.?\s+/i, "Episode ")
      .trim();
  }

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
    // Abaikan jika URL tidak valid
  }
  return href;
}

function parseCardsFromContainer(
  $: cheerio.CheerioAPI,
  container: CheerioSelection,
  origin: string,
  defaultType = "ONA"
): ScrapedCatalogItem[] {
  const results: ScrapedCatalogItem[] = [];
  const seen = new Set<string>();

  container
    .find(".bsx, .bs, article, .bsu")
    .not(EXCLUDED_WIDGET_SELECTORS)
    .each((_, element) => {
      const card = $(element);
      const anchor = card.is("a") ? card : card.find("a[href]").first();
      const rawHref = normalizeUrl(anchor.attr("href"), origin);

      if (!rawHref) return;

      const rawTitle = cleanText(
        anchor.attr("title") ||
          card.find(".tt h2, .tt, h2, h3").first().clone().children().remove().end().text() ||
          card.find(".tt h2, .tt, h2, h3").first().text()
      );

      if (!rawTitle) return;

      const rawType = cleanText(card.find(".typez").text()) || defaultType;
      const rawEpBadge = cleanText(card.find(".epx").text());
      const subtitle = cleanText(card.find(".sb").text());

      const { title, epBadge } = splitTitleAndEpisode(rawTitle, rawEpBadge, rawHref, rawType);
      const isMovie = isMovieContent(rawTitle, rawHref, rawType) || /^movie$/i.test(epBadge);

      const seriesUrl = toSeriesUrl(rawHref, origin);
      if (seen.has(seriesUrl)) return;
      seen.add(seriesUrl);

      results.push({
        title: title || rawTitle,
        slug: generateSlug(title || rawTitle),
        url: seriesUrl,
        cover: getImageUrl($, card, origin),
        type: isMovie ? "Movie" : rawType,
        epBadge: isMovie ? "Movie" : epBadge,
        subtitle,
        source: "Donghive",
      });
    });

  return results;
}

function parseCards(
  $: cheerio.CheerioAPI,
  origin: string,
  selector = ".postbody .listupd, .listupd",
  defaultType = "ONA",
  pickMainFeedContainer = false
): ScrapedCatalogItem[] {
  if (pickMainFeedContainer) {
    // 1. Prioritaskan blok .bixbox yang berjudul "Latest Release" (bukan "Recommendation" / "Popular Today")
    const latestBox = $(".bixbox")
      .not(EXCLUDED_WIDGET_SELECTORS)
      .filter((_, el) => {
        const heading = cleanText($(el).find(".releases h2, .releases h3, h2, h3").first().text());
        return /latest\s*release|rilis\s*terbaru|baru\s*ditambahkan/i.test(heading);
      })
      .first();

    if (latestBox.length > 0) {
      const latestList = latestBox.find(".listupd").not(EXCLUDED_WIDGET_SELECTORS).first();
      if (latestList.length > 0) {
        const parsed = parseCardsFromContainer($, latestList, origin, defaultType);
        if (parsed.length > 0) return parsed;
      }
    }
  }

  const containers = $(selector).not(EXCLUDED_WIDGET_SELECTORS);

  if (pickMainFeedContainer && containers.length > 1) {
    // 2. Cari kontainer .listupd yang memiliki navigasi pagination (.hpage / .pagination) di dalam atau di sampingnya
    const paginatedBlock = containers
      .filter((_, el) => {
        const node = $(el);
        return (
          node.find(".hpage, .pagination").length > 0 ||
          node.siblings(".hpage, .pagination").length > 0 ||
          node.parent().find(".hpage, .pagination").length > 0
        );
      })
      .first();

    // 3. Jika tidak ada pagination (misal halaman 1), ambil kontainer utama pertama setelah mengecualikan .hothome & .series-gen
    const targetContainer =
      paginatedBlock.length > 0 ? paginatedBlock : containers.first();

    return parseCardsFromContainer($, targetContainer, origin, defaultType);
  }

  return parseCardsFromContainer($, containers, origin, defaultType);
}

function extractMetadata($: cheerio.CheerioAPI): Record<string, string> {
  const metadata: Record<string, string> = {};
  const selectors = [
    ".infox .spe span",
    ".info-content .spe span",
    ".bixbox .spe span",
    ".spe span",
  ];

  const elements = $(selectors.join(",")).toArray();
  const seen = new Set<string>();

  for (const element of elements) {
    const node = $(element).clone();
    const label = cleanText(node.find("b, strong, label").first().text())
      .replace(/[:：]\s*$/, "")
      .toLowerCase();

    if (label) {
      node.find("b, strong, label").remove();
      const value = cleanText(node.text());
      if (value && !seen.has(label)) {
        metadata[label] = value;
        seen.add(label);
      }
      continue;
    }

    const raw = cleanText($(element).text());
    const colonIdx = raw.indexOf(":");
    if (colonIdx > 0) {
      const k = raw.slice(0, colonIdx).trim().toLowerCase();
      const v = raw.slice(colonIdx + 1).trim();
      if (k && v && !seen.has(k)) {
        metadata[k] = v;
        seen.add(k);
      }
    }
  }

  return metadata;
}

function findField(metadata: Record<string, string>, aliases: string[]): string | null {
  for (const alias of aliases) {
    const key = Object.keys(metadata).find(
      (item) => item === alias || item.includes(alias)
    );
    if (key && metadata[key]) return metadata[key];
  }
  return null;
}

function extractGenres($: cheerio.CheerioAPI): string[] {
  const genres: string[] = [];
  const seen = new Set<string>();

  $(".genxed a, .mgen a, .genre-info a, .genres a").each((_, element) => {
    const name = cleanText($(element).text());
    if (!name || seen.has(name.toLowerCase())) return;
    seen.add(name.toLowerCase());
    genres.push(name);
  });

  return genres;
}

function extractEpisodes(
  $: cheerio.CheerioAPI,
  origin: string
): ScrapedEpisodeItem[] {
  const episodes: ScrapedEpisodeItem[] = [];
  const seen = new Set<string>();

  const selectors = [
    ".eplister ul li",
    ".eplister li",
    ".episodelist li",
    ".episode-list li",
    ".listing-episode li",
    ".bxcl ul li",
    ".clstyle li",
  ];

  $(selectors.join(",")).each((_, element) => {
    const item = $(element);
    const anchor = item.find("a[href]").first();
    const epUrl = normalizeUrl(anchor.attr("href"), origin);

    if (!epUrl || epUrl === "#" || seen.has(epUrl)) return;
    seen.add(epUrl);

    const rawNum = cleanText(
      item.find(".epl-num, .episode-number").first().text()
    ).replace(/\s*\[\d+\]/g, "");

    const epTitle = cleanText(
      anchor.attr("title") ||
        item.find(".epl-title, .playinfo h4, .playinfo span").first().text() ||
        anchor.text()
    );

    if (!epTitle) return;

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
      : String(episodes.length + 1);

    const parsedNum = parseFloat(epNumStr) || episodes.length + 1;

    episodes.push({
      num: epNumStr,
      episodeNumber: parsedNum,
      slug: `episode-${epNumStr.replace(".", "-")}`,
      title: epTitle || `Episode ${epNumStr}`,
      date: cleanText(item.find(".epl-date, .date").first().text()),
      subtitle: cleanText(item.find(".epl-sub").first().text()),
      url: epUrl,
    });
  });

  return episodes;
}

export async function getLatest(page = 1): Promise<{
  page: number;
  results: ScrapedCatalogItem[];
  hasNext: boolean;
}> {
  const base = getBaseUrl();
  const safePage = Math.max(1, Number(page) || 1);
  const url = safePage === 1 ? `${base}/` : `${base}/page/${safePage}/`;

  const html = await fetchHtml(url, 600);
  const $ = cheerio.load(html);

  return {
    page: safePage,
    results: parseCards($, base, ".postbody .listupd, .listupd", "ONA", true),
    hasNext: $("a.next, .hpage a.r, a.vl").length > 0,
  };
}

export async function getOngoing(page = 1): Promise<ScrapedCatalogItem[]> {
  return donghiveProvider.getCatalog("ongoing", page);
}

export async function getPopular(page = 1): Promise<ScrapedCatalogItem[]> {
  return donghiveProvider.getCatalog("popular", page);
}

export async function getGenres(): Promise<{
  genres: { name: string; slug: string; url: string }[];
}> {
  const base = getBaseUrl();
  const html = await fetchHtml(`${base}/anime/list-mode/`, 3600);
  const $ = cheerio.load(html);

  const results: { name: string; slug: string; url: string }[] = [];
  const seen = new Set<string>();

  $('a[href*="/genre/"], .genxed a, .genre-list a').each((_, element) => {
    const name = cleanText($(element).text());
    const url = normalizeUrl($(element).attr("href"), base);

    if (!name || !url || seen.has(url)) return;
    seen.add(url);

    let slug = generateSlug(name);
    try {
      slug = new URL(url).pathname.replace(/^\/+|\/+$/g, "");
    } catch {
      // Gunakan fallback slug
    }

    results.push({ name, slug, url });
  });

  return { genres: results };
}

export async function getGenre(
  slug: string,
  page = 1
): Promise<{ genre: string; page: number; results: ScrapedCatalogItem[] }> {
  const cleanSlug = cleanText(slug).replace(/^\/+|\/+$/g, "");
  if (!cleanSlug) {
    throw new Error("Slug genre wajib diisi");
  }

  const base = getBaseUrl();
  const safePage = Math.max(1, Number(page) || 1);
  const path =
    safePage > 1
      ? `/genre/${encodeURIComponent(cleanSlug)}/page/${safePage}/`
      : `/genre/${encodeURIComponent(cleanSlug)}/`;

  const html = await fetchHtml(`${base}${path}`, 900);
  const $ = cheerio.load(html);

  return {
    genre: cleanSlug,
    page: safePage,
    results: parseCards($, base, ".postbody .listupd, .listupd", "ONA", true),
  };
}

export const donghiveProvider: DonghuaScraperProvider = {
  name: "Donghive",

  isMatchUrl(url: string): boolean {
    return /donghive\./i.test(url);
  },

  async getCatalog(mode: CatalogMode, page = 1): Promise<ScrapedCatalogItem[]> {
    const base = getBaseUrl();
    const safePage = Math.max(1, Number(page) || 1);

    if (mode === "ongoing") {
      const latestUrl = safePage > 1 ? `${base}/page/${safePage}/` : `${base}/`;
      try {
        const html = await fetchHtml(latestUrl, 600);
        const $ = cheerio.load(html);
        const items = parseCards(
          $,
          base,
          ".postbody .listupd, .listupd",
          "ONA",
          true
        );
        if (items.length > 0) {
          return items;
        }
      } catch {
        // Fallback ke arsip /anime/page/N/?order=update jika /page/N/ gagal
      }

      const fallbackUrl =
        safePage > 1
          ? `${base}/anime/page/${safePage}/?order=update`
          : `${base}/anime/?order=update`;
      const fallbackHtml = await fetchHtml(fallbackUrl, 600);
      const $fallback = cheerio.load(fallbackHtml);
      return parseCards(
        $fallback,
        base,
        ".postbody .listupd, .listupd",
        "ONA",
        true
      );
    }

    let targetUrl = "";
    if (mode === "popular") {
      targetUrl =
        safePage > 1
          ? `${base}/anime/page/${safePage}/?order=popular`
          : `${base}/anime/?order=popular`;
    } else if (mode === "movie") {
      targetUrl =
        safePage > 1
          ? `${base}/anime/page/${safePage}/?type=movie&order=update`
          : `${base}/anime/?type=movie&order=update`;
    } else {
      targetUrl =
        safePage > 1
          ? `${base}/anime/page/${safePage}/?status=completed&order=update`
          : `${base}/anime/?status=completed&order=update`;
    }

    const html = await fetchHtml(targetUrl, 600);
    const $ = cheerio.load(html);

    const defaultType = mode === "movie" ? "Movie" : "ONA";
    const items = parseCards(
      $,
      base,
      ".postbody .listupd, .listupd",
      defaultType,
      true
    );

    if (mode === "completed") {
      return items.map((item) => ({
        ...item,
        epBadge: item.epBadge || "Completed",
      }));
    }

    return items;
  },

  async search(query: string): Promise<ScrapedCatalogItem[]> {
    const cleanQuery = cleanText(query);
    if (!cleanQuery) {
      return [];
    }

    const base = getBaseUrl();
    const html = await fetchHtml(`${base}/?s=${encodeURIComponent(cleanQuery)}`, 600);
    const $ = cheerio.load(html);

    return parseCards($, base, ".postbody .listupd, .listupd", "ONA", false);
  },

  async getSchedule(): Promise<ScrapedScheduleGroup[]> {
    const base = getBaseUrl();
    const html = await fetchHtml(`${base}/schedule/`, 1800);
    const $ = cheerio.load(html);
    const schedule: ScrapedScheduleGroup[] = [];

    $(".bixbox").each((_, element) => {
      const heading = cleanText($(element).find(".releases h3, h3").first().text());
      const dayKey = Object.keys(DAYS).find((key) =>
        heading.toLowerCase().includes(key)
      );

      if (!dayKey) return;

      const items: ScrapedScheduleGroup["items"] = [];
      const seen = new Set<string>();

      $(element)
        .find(".bs .bsx a, .bsx a, a[href]")
        .each((__, anchor) => {
          const url = normalizeUrl($(anchor).attr("href"), base);
          const title = cleanText(
            $(anchor).attr("title") ||
              $(anchor).find(".tt").clone().children().remove().end().text() ||
              $(anchor).text()
          );

          if (!title || !url || seen.has(url)) return;
          seen.add(url);

          const cardEl = $(anchor).closest(".bsx").length
            ? $(anchor).closest(".bsx")
            : $(anchor);

          items.push({
            title,
            slug: generateSlug(title),
            url: toSeriesUrl(url, base),
            cover: getImageUrl($, cardEl, base),
          });
        });

      if (items.length > 0) {
        schedule.push({
          day: DAYS[dayKey],
          items,
        });
      }
    });

    if (schedule.length === 0) {
      $("h2, h3").each((_, heading) => {
        const raw = cleanText($(heading).text());
        const dayKey = Object.keys(DAYS).find((key) => raw.toLowerCase() === key);

        if (!dayKey) return;

        const items: ScrapedScheduleGroup["items"] = [];
        const seen = new Set<string>();

        $(heading)
          .nextUntil("h2, h3")
          .find("a[href]")
          .each((__, anchor) => {
            const title = cleanText($(anchor).text());
            const url = normalizeUrl($(anchor).attr("href"), base);

            if (!title || !url || seen.has(url)) return;
            seen.add(url);

            items.push({
              title,
              slug: generateSlug(title),
              url: toSeriesUrl(url, base),
              cover: getImageUrl($, $(anchor), base),
            });
          });

        if (items.length > 0) {
          schedule.push({
            day: DAYS[dayKey],
            items,
          });
        }
      });
    }

    return schedule;
  },

  async getDetail(url: string): Promise<ScrapedDonghuaDetail> {
    let origin = getBaseUrl();
    try {
      origin = new URL(url).origin;
    } catch {
      url = normalizeUrl(url, origin);
    }

    if (!url || !this.isMatchUrl(url)) {
      throw new Error("URL Donghive tidak valid");
    }

    let html = await fetchHtml(url, 300);
    let $ = cheerio.load(html);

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

    const jsonLd = extractJsonLd($);
    const rawMeta = extractMetadata($);
    const genres = extractGenres($);

    const rawTitle =
      getTextBySelectors($, [
        "h1.entry-title",
        ".entry-title",
        ".infox h1",
        ".anime-title",
      ]) ||
      getMetaContent($, ['meta[property="og:title"]']) ||
      "Tanpa Judul";

    const title =
      rawTitle
        .replace(/\bEp(?:isode)?\.?\s+\d+.*$/i, "")
        .replace(/\b(Indonesia|English|Sub|Subtitle).*$/i, "")
        .replace(/[-–:|]+$/, "")
        .trim() || rawTitle;

    const altTitle = getTextBySelectors($, [
      ".alter",
      ".alternative-title",
      ".alternative",
      ".jtitle",
    ]);

    const cover =
      normalizeUrl(
        getMetaContent($, [
          'meta[property="og:image"]',
          'meta[name="twitter:image"]',
        ]),
        origin
      ) ||
      normalizeUrl($(".thumb img").first().attr("data-src"), origin) ||
      normalizeUrl($(".thumb img").first().attr("data-lazy-src"), origin) ||
      normalizeUrl($(".thumb img").first().attr("src"), origin) ||
      normalizeUrl($(".bigcover img").first().attr("src"), origin);

    const ratingRaw =
      getTextBySelectors($, [
        ".rating .rating-score",
        ".rating-prc .num",
        ".rating strong",
        '[itemprop="ratingValue"]',
      ]).replace(/rating/i, "") || getJsonValue(jsonLd, ["ratingValue"]);

    const rating = parseFloat(ratingRaw) || 0;

    const rawSynopsisCandidate =
      getTextBySelectors($, [
        ".bixbox.synp .entry-content",
        ".synp .entry-content",
        ".entry-content .description",
        ".synopsis",
        ".anime-synopsis",
        ".infox .desc",
        ".info-content .desc",
        '.entry-content[itemprop="description"]',
        '[itemprop="description"]',
      ]) ||
      getMetaContent($, [
        'meta[name="description"]',
        'meta[property="og:description"]',
      ]) ||
      getJsonValue(jsonLd, ["description"]);

    const synopsis = cleanSynopsisText(rawSynopsisCandidate);

    const updated =
      getTextBySelectors($, [
        ".last-updated",
        ".updated",
        "time.updated",
        ".entry-meta time",
      ]) || null;

    const metadata: ScrapedDonghuaMetadata = {
      status: findField(rawMeta, ["status"]),
      type: findField(rawMeta, ["type"]),
      season: findField(rawMeta, ["season"]),
      released: findField(rawMeta, ["released"]),
      year: findField(rawMeta, ["year"]),
      totalEpisodes: findField(rawMeta, ["episodes"]),
      duration: findField(rawMeta, ["duration"]),
      studio: findField(rawMeta, ["studio"]),
      network: findField(rawMeta, ["network"]),
      country: findField(rawMeta, ["country"]),
      author: findField(rawMeta, ["author"]),
      director: findField(rawMeta, ["director"]),
      fansub: findField(rawMeta, ["fansub"]),
      genres,
      raw: rawMeta,
    };

    const info: Record<string, string> = {};
    for (const [key, val] of Object.entries(rawMeta)) {
      const formattedKey = key.charAt(0).toUpperCase() + key.slice(1);
      info[formattedKey] = val;
    }
    if (metadata.status) info["Status"] = metadata.status;
    if (metadata.type) info["Type"] = metadata.type;
    if (metadata.season) info["Season"] = metadata.season;
    if (metadata.released) info["Released"] = metadata.released;
    if (metadata.year) info["Year"] = metadata.year;
    if (metadata.totalEpisodes) info["Episodes"] = metadata.totalEpisodes;
    if (metadata.duration) info["Duration"] = metadata.duration;
    if (metadata.studio) info["Studio"] = metadata.studio;
    if (metadata.network) info["Network"] = metadata.network;
    if (metadata.country) info["Country"] = metadata.country;
    if (metadata.author) info["Author"] = metadata.author;
    if (metadata.director) info["Director"] = metadata.director;
    if (metadata.fansub) info["Fansub"] = metadata.fansub;

    const movieFlag = isMovieContent(title, url, metadata.type || "");
    let episodes = extractEpisodes($, origin);

    if (episodes.length === 0 && title && title !== "Tanpa Judul") {
      try {
        const searchHtml = await fetchHtml(
          `${origin}/?s=${encodeURIComponent(title)}`,
          300
        );
        const $search = cheerio.load(searchHtml);
        const firstPostUrl = normalizeUrl(
          $search(".listupd .bs .bsx a, .listupd .bsx a").first().attr("href"),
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
            episodes = extractEpisodes($, origin);
          }

          if (episodes.length === 0) {
            episodes = extractEpisodes($post, origin);
          }
        }
      } catch {
        // Abaikan jika fallback gagal
      }
    }

    if (episodes.length === 1 && (movieFlag || episodes[0].episodeNumber > 500)) {
      episodes[0] = {
        ...episodes[0],
        num: "1",
        episodeNumber: 1,
        slug: "episode-1",
        title: movieFlag ? `${title} (Movie)` : episodes[0].title,
      };
    }

    if (
      episodes.length === 0 &&
      $("#embed_holder iframe, .player-embed iframe").length > 0
    ) {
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
      source: "Donghive",
      url,
      slug: generateSlug(title),
      title,
      altTitle,
      cover,
      rating,
      info,
      metadata,
      genres,
      synopsis,
      updated,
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

    if (!url || !this.isMatchUrl(url)) {
      throw new Error("URL episode Donghive tidak valid");
    }

    const html = await fetchHtml(url, 600);
    const $ = cheerio.load(html);
    const title = cleanText($("h1.entry-title").first().text()) || "Episode Donghua";

    const streams: ScrapedStreamSource[] = [];
    const seenUrl = new Set<string>();

    const defaultIframeEl = $("#embed_holder iframe, .player-embed iframe").first();
    const defaultIframe =
      normalizeUrl(defaultIframeEl.attr("src"), origin) ||
      normalizeUrl(defaultIframeEl.attr("data-src"), origin) ||
      normalizeUrl(defaultIframeEl.attr("data-lazy-src"), origin);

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
        decoded = val;
      }

      const srcMatch = decoded.match(/src=["']([^"']+)["']/i);
      const rawCandidate = srcMatch?.[1] || (/^https?:\/\//i.test(decoded) ? decoded : "");
      const streamUrl = normalizeUrl(rawCandidate, origin);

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
      const groupHeading = cleanText(
        $(box).find(".sorattlx, strong, h3").first().text()
      );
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
      $(".naveps .nvs a[rel='prev'], .naveps .nvs:first-child a")
        .first()
        .attr("href"),
      origin
    );
    const nextUrl = normalizeUrl(
      $(".naveps .nvs a[rel='next'], .naveps .nvs:last-child a")
        .first()
        .attr("href"),
      origin
    );
    const seriesUrl = normalizeUrl($(".naveps .nvsc a").first().attr("href"), origin);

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

export default donghiveProvider;
