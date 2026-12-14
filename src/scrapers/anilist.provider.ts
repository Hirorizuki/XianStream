const ANILIST_API = "https://graphql.anilist.co";

export interface AniListEnrichment {
  anilistId: number;
  bannerUrl: string | null;
  coverUrl: string | null;
  rating: number | null;
  releaseYear: number | null;
  totalEpisodes: number | null;
  studio: string | null;
  trailerUrl: string | null;
}

export async function enrichWithAniList(title: string): Promise<AniListEnrichment | null> {
  const gql = `
    query ($search: String) {
      Media(search: $search, type: ANIME, countryOfOrigin: "CN", sort: SEARCH_MATCH) {
        id
        bannerImage
        coverImage { extraLarge large }
        averageScore
        seasonYear
        episodes
        studios(isMain: true) { nodes { name } }
        trailer { id site }
      }
    }
  `;

  try {
    const res = await fetch(ANILIST_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ query: gql, variables: { search: title } }),
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 86400 }, // Cache metadata AniList 24 jam
    });

    if (!res.ok) return null;
    const json = await res.json();
    const media = json?.data?.Media;
    if (!media) return null;

    return {
      anilistId: media.id,
      bannerUrl: media.bannerImage || null,
      coverUrl: media.coverImage?.extraLarge || media.coverImage?.large || null,
      rating: media.averageScore ? Number((media.averageScore / 10).toFixed(1)) : null,
      releaseYear: media.seasonYear || null,
      totalEpisodes: media.episodes || null,
      studio: media.studios?.nodes?.[0]?.name || null,
      trailerUrl:
        media.trailer?.site === "youtube" && media.trailer?.id
          ? `https://www.youtube.com/watch?v=${media.trailer.id}`
          : null,
    };
  } catch {
    return null;
  }
}