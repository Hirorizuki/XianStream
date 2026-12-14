import { animexinProvider } from "./providers/animexin.provider";
import { donghiveProvider } from "./providers/donghive.provider";
import {
  DonghuaScraperProvider,
  ScrapedCatalogItem,
  ScrapedDonghuaDetail,
  ScrapedEpisodeStream,
  ScrapedScheduleGroup,
} from "./types";

// Cukup ubah urutan atau tambah/hapus provider di sini jika sumber scrape berubah
const PROVIDERS: DonghuaScraperProvider[] = [
  animexinProvider,
  donghiveProvider,
];

function resolveProviderByUrl(url: string): DonghuaScraperProvider {
  return PROVIDERS.find((p) => p.isMatchUrl(url)) || PROVIDERS[0];
}

export const scraperManager = {
  getActiveProviders(): string[] {
    return PROVIDERS.map((p) => p.name);
  },

  async getCatalog(mode: "ongoing" | "popular", page = 1): Promise<ScrapedCatalogItem[]> {
    for (const provider of PROVIDERS) {
      try {
        const items = await provider.getCatalog(mode, page);
        if (items.length > 0) return items;
      } catch (err) {
        console.warn(`[ScraperManager] ${provider.name} gagal memuat katalog (${mode}):`, err);
      }
    }
    return [];
  },

  async search(query: string): Promise<ScrapedCatalogItem[]> {
    for (const provider of PROVIDERS) {
      try {
        const items = await provider.search(query);
        if (items.length > 0) return items;
      } catch (err) {
        console.warn(`[ScraperManager] ${provider.name} gagal mencari "${query}":`, err);
      }
    }
    return [];
  },

  async getSchedule(): Promise<ScrapedScheduleGroup[]> {
    for (const provider of PROVIDERS) {
      try {
        const schedule = await provider.getSchedule();
        if (schedule.length > 0) return schedule;
      } catch (err) {
        console.warn(`[ScraperManager] ${provider.name} gagal memuat jadwal:`, err);
      }
    }
    return [];
  },

  async getDetail(url: string): Promise<ScrapedDonghuaDetail> {
    const provider = resolveProviderByUrl(url);
    return provider.getDetail(url);
  },

  async getEpisode(url: string): Promise<ScrapedEpisodeStream> {
    const provider = resolveProviderByUrl(url);
    return provider.getEpisode(url);
  },
};