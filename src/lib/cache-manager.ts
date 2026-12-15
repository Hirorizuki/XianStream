import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

export const CACHE_SCHEMA_VERSION = "2026.12.16-v1";
export const STALE_CACHE_TTL_MS = 1000 * 60 * 20; // 20 menit

export function getActiveBuildVersion(): string {
  const commitSha =
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ||
    process.env.VERCEL_DEPLOYMENT_ID ||
    "local-dev";

  const shortSha = commitSha.slice(0, 12);
  return `${CACHE_SCHEMA_VERSION}:${shortSha}`;
}

export interface PurgeCacheOptions {
  forceAll?: boolean;
  slug?: string;
}

export interface PurgeCacheResult {
  version: string;
  resetDonghuaCount: number;
  deletedInvalidEpisodes: number;
  revalidatedPaths: string[];
}

export async function purgeStaleCaches(
  options: PurgeCacheOptions = {}
): Promise<PurgeCacheResult> {
  const { forceAll = false, slug } = options;
  const cutoffDate = new Date(Date.now() - STALE_CACHE_TTL_MS);

  let resetDonghuaCount = 0;
  let deletedInvalidEpisodes = 0;

  try {
    // 1. Bersihkan entri episode tidak valid (nomor <= 0)
    const invalidEpisodes = await prisma.episode.deleteMany({
      where: {
        episodeNumber: { lte: 0 },
      },
    });
    deletedInvalidEpisodes = invalidEpisodes.count;

    // 2. Tandai record Donghua yang cache-nya sudah kedaluwarsa agar otomatis di-scrape ulang
    if (slug) {
      const updatedSingle = await prisma.donghua.updateMany({
        where: { slug },
        data: { lastScrapedAt: null },
      });
      resetDonghuaCount = updatedSingle.count;
    } else if (forceAll) {
      const updatedAll = await prisma.donghua.updateMany({
        where: {
          lastScrapedAt: { not: null },
        },
        data: { lastScrapedAt: null },
      });
      resetDonghuaCount = updatedAll.count;
    } else {
      const staleRows = await prisma.donghua.findMany({
        where: {
          lastScrapedAt: { lt: cutoffDate },
        },
        select: { id: true },
        take: 100,
      });

      if (staleRows.length > 0) {
        const updatedBatch = await prisma.donghua.updateMany({
          where: {
            id: { in: staleRows.map((row) => row.id) },
          },
          data: { lastScrapedAt: null },
        });
        resetDonghuaCount = updatedBatch.count;
      }
    }
  } catch (error) {
    console.warn("[CacheManager] Gagal membersihkan cache database:", error);
  }

  // 3. Ganti cache halaman Next.js dengan render terbaru
  const revalidatedPaths: string[] = ["/", "/explore"];
  try {
    revalidatePath("/", "layout");
    revalidatePath("/", "page");
    revalidatePath("/explore", "page");

    if (slug) {
      const detailPath = `/donghua/${slug}`;
      revalidatePath(detailPath, "page");
      revalidatedPaths.push(detailPath);
    }
  } catch (error) {
    console.warn("[CacheManager] Gagal menjalankan revalidatePath:", error);
  }

  return {
    version: getActiveBuildVersion(),
    resetDonghuaCount,
    deletedInvalidEpisodes,
    revalidatedPaths,
  };
}
