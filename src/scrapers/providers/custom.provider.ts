import { DonghuaScraperProvider } from "../types";

/**
 * TEMPLATE PROVIDER BARU
 * Cara pakai:
 * 1. Isi logika parsing HTML sesuai struktur website target baru.
 * 2. Daftarkan `customProvider` ke dalam array `PROVIDERS` di `src/scrapers/index.ts`.
 */
export const customProvider: DonghuaScraperProvider = {
  name: "CustomSource",

  isMatchUrl(url: string): boolean {
    return /contoh-web-donghua-baru\.com/i.test(url);
  },

  async getCatalog() {
    return [];
  },

  async search() {
    return [];
  },

  async getSchedule() {
    return [];
  },

  async getDetail(url: string) {
    throw new Error(`Detail parser belum diimplementasikan untuk ${url}`);
  },

  async getEpisode(url: string) {
    throw new Error(`Episode parser belum diimplementasikan untuk ${url}`);
  },
};