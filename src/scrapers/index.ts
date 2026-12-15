import {
  CatalogMode,
  DonghuaScraperProvider,
  ScrapedCatalogItem,
  ScrapedDonghuaDetail,
  ScrapedEpisodeStream,
  ScrapedScheduleGroup,
} from "./types";
import { animexinProvider } from "./providers/animexin.provider";
import { donghiveProvider } from "./providers/donghive.provider";

const providers: DonghuaScraperProvider[] = [donghiveProvider, animexinProvider];

export const scraperManager = {
  getActiveProviders(): string[] {
    return providers.map((p) => p.name);
  },

  getProviderByUrl(url: string): DonghuaScraperProvider {
    return providers.find((p) => p.isMatchUrl(url)) || donghiveProvider;
  },

  getProviderByName(source?: "animexin" | "donghive"): DonghuaScraperProvider {
    if (source === "animexin") return animexinProvider;
    return donghiveProvider;
  },

  async getCatalog(
    mode: CatalogMode,
    page = 1,
    source?: "animexin" | "donghive"
  ): Promise<ScrapedCatalogItem[]> {
    return this.getProviderByName(source).getCatalog(mode, page);
  },

  async search(
    query: string,
    source?: "animexin" | "donghive"
  ): Promise<ScrapedCatalogItem[]> {
    return this.getProviderByName(source).search(query);
  },

  async getSchedule(
    source?: "animexin" | "donghive"
  ): Promise<ScrapedScheduleGroup[]> {
    return this.getProviderByName(source).getSchedule();
  },

  async getDetail(url: string): Promise<ScrapedDonghuaDetail> {
    const provider = this.getProviderByUrl(url);
    return provider.getDetail(url);
  },

  async getEpisode(url: string): Promise<ScrapedEpisodeStream> {
    const provider = this.getProviderByUrl(url);
    return provider.getEpisode(url);
  },
};
