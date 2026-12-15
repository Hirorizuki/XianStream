export type CatalogMode = "ongoing" | "popular" | "movie" | "completed";

export interface ScrapedCatalogItem {
  title: string;
  slug: string;
  url: string;
  cover: string;
  type: string;
  epBadge: string;
  source: string;
}

export interface ScrapedEpisodeItem {
  num: string;
  episodeNumber: number;
  slug: string;
  title: string;
  date: string;
  url: string;
}

export interface ScrapedDonghuaDetail {
  source: string;
  url: string;
  slug: string;
  title: string;
  altTitle: string;
  cover: string;
  rating: number;
  info: Record<string, string>;
  genres: string[];
  synopsis: string;
  episodes: ScrapedEpisodeItem[];
}

export interface ScrapedStreamSource {
  label: string;
  url: string;
  isHls: boolean;
}

export interface ScrapedDownloadGroup {
  quality: string;
  links: { host: string; url: string }[];
}

export interface ScrapedEpisodeStream {
  title: string;
  url: string;
  streams: ScrapedStreamSource[];
  downloads: ScrapedDownloadGroup[];
  prevUrl: string;
  nextUrl: string;
  seriesUrl: string;
}

export interface ScrapedScheduleGroup {
  day: string;
  items: {
    title: string;
    slug: string;
    url: string;
    cover: string;
  }[];
}

export interface DonghuaScraperProvider {
  name: string;
  isMatchUrl(url: string): boolean;
  getCatalog(mode: CatalogMode, page?: number): Promise<ScrapedCatalogItem[]>;
  search(query: string): Promise<ScrapedCatalogItem[]>;
  getSchedule(): Promise<ScrapedScheduleGroup[]>;
  getDetail(url: string): Promise<ScrapedDonghuaDetail>;
  getEpisode(url: string): Promise<ScrapedEpisodeStream>;
}
