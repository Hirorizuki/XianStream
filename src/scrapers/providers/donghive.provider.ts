import * as cheerio from "cheerio";
import { DonghuaScraperProvider } from "../types";
import { animexinProvider } from "./animexin.provider";
import { cleanText, fetchHtml, generateSlug, normalizeUrl } from "../utils";

function getBaseUrl(): string {
  return (process.env.DONGHIVE_BASE_URL || "https://donghive.vip").replace(/\/+$/, "");
}

export const donghiveProvider: DonghuaScraperProvider = {
  name: "Donghive",

  isMatchUrl(url: string): boolean {
    return /donghive\./i.test(url);
  },

  async getCatalog(mode: "ongoing" | "popular", page = 1) {
    const base = getBaseUrl();
    const path =
      mode === "popular"
        ? page > 1
          ? `/anime/page/${page}/?order=popular`
          : `/anime/?order=popular`
        : page > 1
        ? `/anime/page/${page}/?status=ongoing&order=update`
        : `/anime/?status=ongoing&order=update`;

    const html = await fetchHtml(`${base}${path}`, 900);
    const $ = cheerio.load(html);
    const list = [];
    const seen = new Set<string>();

    $(".listupd .bs .bsx a").each((_, el) => {
      const href = normalizeUrl($(el).attr("href"), base);
      if (!href || seen.has(href)) return;
      seen.add(href);

      const title = cleanText(
        $(el).attr("title") ||
          $(el).find(".tt").clone().children().remove().end().text()
      );
      const cover = normalizeUrl(
        $(el).find("img").attr("src") || $(el).find("img").attr("data-src"),
        base
      );
      const type = cleanText($(el).find(".typez").text()) || "ONA";
      const epBadge = cleanText($(el).find(".epx").text());

      if (title) {
        list.push({
          title,
          slug: generateSlug(title),
          url: href,
          cover,
          type,
          epBadge,
          source: "Donghive",
        });
      }
    });

    return list;
  },

  async search(query: string) {
    const base = getBaseUrl();
    const html = await fetchHtml(`${base}/?s=${encodeURIComponent(query)}`, 600);
    const $ = cheerio.load(html);
    const results = [];
    const seen = new Set<string>();

    $(".listupd .bs .bsx a").each((_, el) => {
      const href = normalizeUrl($(el).attr("href"), base);
      if (!href || seen.has(href)) return;
      seen.add(href);

      const title = cleanText(
        $(el).attr("title") ||
          $(el).find(".tt").clone().children().remove().end().text() ||
          $(el).find("h2").text()
      );
      const cover = normalizeUrl(
        $(el).find("img").attr("src") || $(el).find("img").attr("data-src"),
        base
      );
      const type = cleanText($(el).find(".typez").text()) || "ONA";
      const epBadge = cleanText($(el).find(".epx").text());

      if (title) {
        results.push({
          title,
          slug: generateSlug(title),
          url: href,
          cover,
          type,
          epBadge,
          source: "Donghive",
        });
      }
    });

    return results;
  },

  async getSchedule() {
    // Menggunakan struktur WordPress anime/donghua serupa
    const base = getBaseUrl();
    const html = await fetchHtml(`${base}/schedule/`, 1800);
    const $ = cheerio.load(html);
    const schedule = [];

    $(".bixbox").each((_, box) => {
      const dayRaw = $(box).find(".releases h3, h3").first().text().trim();
      if (!dayRaw || !/monday|tuesday|wednesday|thursday|friday|saturday|sunday/i.test(dayRaw)) {
        return;
      }

      const items = [];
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
            items.push({ title, slug: generateSlug(title), url: href, cover });
          }
        });

      if (items.length > 0) schedule.push({ day: cleanText(dayRaw), items });
    });

    return schedule;
  },

  async getDetail(url: string) {
    const detail = await animexinProvider.getDetail(url);
    return { ...detail, source: "Donghive" };
  },

  async getEpisode(url: string) {
    return animexinProvider.getEpisode(url);
  },
};