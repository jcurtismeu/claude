/**
 * Lightweight HTML metadata extractor using regex.
 * Extracts Open Graph tags, meta tags, and JSON-LD structured data.
 */

export interface HtmlMetadata {
  ogTags: Record<string, string>;
  metaTags: Record<string, string>;
  jsonLd: Record<string, unknown>[];
  title: string | null;
}

export function extractMetadata(html: string): HtmlMetadata {
  return {
    ogTags: extractOgTags(html),
    metaTags: extractMetaTags(html),
    jsonLd: extractJsonLd(html),
    title: extractTitle(html),
  };
}

function extractOgTags(html: string): Record<string, string> {
  const tags: Record<string, string> = {};
  // Match <meta property="og:..." content="...">
  const regex = /<meta\s+[^>]*property=["']og:([^"']+)["'][^>]*content=["']([^"']*)["'][^>]*\/?>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    tags[match[1]] = decodeHtmlEntities(match[2]);
  }
  // Also match reversed attribute order: content before property
  const regex2 = /<meta\s+[^>]*content=["']([^"']*)["'][^>]*property=["']og:([^"']+)["'][^>]*\/?>/gi;
  while ((match = regex2.exec(html)) !== null) {
    tags[match[2]] = decodeHtmlEntities(match[1]);
  }
  return tags;
}

function extractMetaTags(html: string): Record<string, string> {
  const tags: Record<string, string> = {};
  // Match <meta name="..." content="...">
  const regex = /<meta\s+[^>]*name=["']([^"']+)["'][^>]*content=["']([^"']*)["'][^>]*\/?>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    tags[match[1]] = decodeHtmlEntities(match[2]);
  }
  // Reversed order
  const regex2 = /<meta\s+[^>]*content=["']([^"']*)["'][^>]*name=["']([^"']+)["'][^>]*\/?>/gi;
  while ((match = regex2.exec(html)) !== null) {
    tags[match[2]] = decodeHtmlEntities(match[1]);
  }
  return tags;
}

function extractJsonLd(html: string): Record<string, unknown>[] {
  const results: Record<string, unknown>[] = [];
  const regex = /<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1]);
      if (Array.isArray(parsed)) {
        results.push(...parsed);
      } else {
        results.push(parsed);
      }
    } catch {
      // Skip malformed JSON-LD
    }
  }
  return results;
}

function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? decodeHtmlEntities(match[1].trim()) : null;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, '/')
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(parseInt(code, 10)));
}

/**
 * Extract a numeric value from a string like "1.2M views", "15K likes", etc.
 */
export function parseMetricString(str: string | undefined | null): number | null {
  if (!str) return null;

  // Remove commas and whitespace
  const cleaned = str.replace(/,/g, '').trim();

  // Match number with optional multiplier suffix
  const match = cleaned.match(/([\d.]+)\s*([KMBkmb])?/);
  if (!match) return null;

  let value = parseFloat(match[1]);
  if (isNaN(value)) return null;

  const suffix = match[2]?.toUpperCase();
  if (suffix === 'K') value *= 1_000;
  else if (suffix === 'M') value *= 1_000_000;
  else if (suffix === 'B') value *= 1_000_000_000;

  return Math.round(value);
}
