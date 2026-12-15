import {
  CatalogMode,
  DonghuaScraperProvider,
  ScrapedCatalogItem,
  ScrapedDonghuaDetail,
  ScrapedEpisodeStream,
  ScrapedScheduleGroup,
} from "./types";
import { animexinProvider } from "./providers/animexin.provider";

const providers: DonghuaScraperProvider[] = [animexinProvider];

export const scraperManager = {
  getProviderByUrl(url: string): DonghuaScraperProvider {
    return providers.find((p) => p.isMatchUrl(url)) || animexinProvider;
  },

  async getCatalog(mode: CatalogMode, page = 1): Promise<ScrapedCatalogItem[]> {
    return animexinProvider.getCatalog(mode, page);
  },

  async search(query: string): Promise<ScrapedCatalogItem[]> {
    return animexinProvider.search(query);
  },

  async getSchedule(): Promise<ScrapedScheduleGroup[]> {
    return animexinProvider.getSchedule();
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
