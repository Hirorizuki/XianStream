export const SCRAPER_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
};

export function cleanText(str: unknown): string {
  return String(str || "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function generateSlug(text: string): string {
  return cleanText(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function normalizeUrl(raw: string | undefined, origin: string): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed.startsWith("javascript:") ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("data:")
  ) {
    return "";
  }
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;

  try {
    const parsed = new URL(trimmed, origin);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return "";
    }
    return parsed.href;
  } catch {
    return trimmed.startsWith("/") ? `${origin}${trimmed}` : `${origin}/${trimmed}`;
  }
}

export async function fetchHtml(url: string, revalidateSeconds = 900): Promise<string> {
  const res = await fetch(url, {
    headers: SCRAPER_HEADERS,
    redirect: "follow",
    signal: AbortSignal.timeout(15000),
    next: { revalidate: revalidateSeconds },
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} saat mengakses ${new URL(url).hostname}`);
  }

  return res.text();
}
