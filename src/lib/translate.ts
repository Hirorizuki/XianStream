const SEO_BOILERPLATE_PATTERNS: RegExp[] = [
  /watch\s+streaming\s+.+?\s+on\s+donghive/i,
  /you\s+can\s+also\s+download\s+free/i,
  /720p\s+360p\s+240p\s+480p/i,
  /hardsub\s+softsub\s+english\s+subbed\s+is\s+already\s+contained/i,
  /according\s+to\s+your\s+connection\s+to\s+save\s+internet\s+quota/i,
  /nonton\s+streaming\s+.+?\s+sub\s+indo/i,
];

const INDONESIAN_MARKERS = new Set([
  "yang",
  "dan",
  "dengan",
  "untuk",
  "adalah",
  "dari",
  "dalam",
  "pada",
  "seorang",
  "kekuatan",
  "dunia",
  "kehidupan",
  "setelah",
  "namun",
  "tetapi",
  "mereka",
  "menjadi",
  "sebagai",
  "karena",
  "ketika",
  "bahwa",
  "oleh",
  "ini",
  "itu",
]);

export function cleanSynopsisText(raw?: string | null): string {
  if (!raw) return "";

  const cleaned = raw
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?[^>]+(>|$)/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\(Source:\s*AniList\)/gi, "")
    .replace(/^English\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned || cleaned.length < 25) return "";

  for (const pattern of SEO_BOILERPLATE_PATTERNS) {
    if (pattern.test(cleaned)) {
      return "";
    }
  }

  return cleaned;
}

export function isLikelyIndonesian(text: string): boolean {
  const words = text
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  if (words.length < 6) return false;

  let idHits = 0;
  for (const word of words) {
    if (INDONESIAN_MARKERS.has(word)) {
      idHits += 1;
    }
  }

  return idHits / words.length >= 0.08;
}

function splitIntoChunks(text: string, maxLen = 1400): string[] {
  if (text.length <= maxLen) return [text];

  const sentences = text.match(/[^.!?]+[.!?]+|\s*[^.!?]+$/g) || [text];
  const chunks: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    if ((current + sentence).length > maxLen && current.trim().length > 0) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current += sentence;
    }
  }

  if (current.trim().length > 0) {
    chunks.push(current.trim());
  }

  return chunks;
}

async function translateChunkGoogle(chunk: string): Promise<string | null> {
  try {
    const endpoint = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=id&dt=t&q=${encodeURIComponent(
      chunk
    )}`;

    const res = await fetch(endpoint, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });

    if (!res.ok) return null;

    const data: unknown = await res.json();
    if (!Array.isArray(data) || !Array.isArray(data[0])) return null;

    const translated = (data[0] as unknown[])
      .map((segment) =>
        Array.isArray(segment) && typeof segment[0] === "string"
          ? segment[0]
          : ""
      )
      .join("")
      .trim();

    return translated || null;
  } catch {
    return null;
  }
}

async function translateChunkMyMemory(chunk: string): Promise<string | null> {
  try {
    const trimmed = chunk.slice(0, 480);
    const endpoint = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      trimmed
    )}&langpair=en|id`;

    const res = await fetch(endpoint, {
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });

    if (!res.ok) return null;

    const data = (await res.json()) as {
      responseData?: { translatedText?: string };
    };

    const translated = data?.responseData?.translatedText?.trim();
    if (!translated || /MYMEMORY WARNING/i.test(translated)) return null;

    return translated;
  } catch {
    return null;
  }
}

export async function translateToIndonesian(rawText: string): Promise<string> {
  const cleaned = cleanSynopsisText(rawText) || rawText.trim();
  if (!cleaned) return "";

  if (isLikelyIndonesian(cleaned)) {
    return cleaned;
  }

  const chunks = splitIntoChunks(cleaned, 1400);
  const translatedParts: string[] = [];

  for (const chunk of chunks) {
    const googleResult = await translateChunkGoogle(chunk);
    if (googleResult) {
      translatedParts.push(googleResult);
      continue;
    }

    const fallbackResult = await translateChunkMyMemory(chunk);
    if (fallbackResult) {
      translatedParts.push(fallbackResult);
      continue;
    }

    translatedParts.push(chunk);
  }

  return translatedParts.join(" ").replace(/\s+/g, " ").trim();
}

export async function fetchAniListSynopsis(title: string): Promise<string> {
  const cleanTitle = title
    .replace(/\bSeason\s+\d+\b/i, (match) => match)
    .replace(/\b(Indonesia|English|Sub|Subtitle).*$/i, "")
    .trim();

  if (!cleanTitle) return "";

  const query = `
    query ($search: String) {
      Media(search: $search, type: ANIME, sort: SEARCH_MATCH) {
        description(asHtml: false)
      }
    }
  `;

  try {
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        query,
        variables: { search: cleanTitle },
      }),
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 86400 },
    });

    if (!res.ok) return "";

    const json = (await res.json()) as {
      data?: { Media?: { description?: string | null } };
    };

    return cleanSynopsisText(json?.data?.Media?.description);
  } catch {
    return "";
  }
}
