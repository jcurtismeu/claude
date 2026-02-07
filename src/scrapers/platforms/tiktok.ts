import { SocialMetrics } from '../../types';
import { fetchUrl, fetchJson } from '../http-client';
import { extractMetadata, parseMetricString } from '../html-parser';

/**
 * Fetch TikTok video metrics.
 *
 * Strategy:
 * 1. Use oEmbed API for basic metadata
 * 2. Fetch page and extract from embedded JSON data and meta tags
 */
export async function scrapeTikTok(videoId: string, originalUrl: string): Promise<SocialMetrics> {
  const metrics: SocialMetrics = {
    platform: 'tiktok',
    postId: videoId,
    url: originalUrl,
    title: null,
    views: null,
    likes: null,
    shares: null,
    comments: null,
    fetchedAt: new Date().toISOString(),
  };

  // Strategy 1: oEmbed API
  try {
    const oembedUrl = `https://www.tiktok.com/oembed?url=${encodeURIComponent(originalUrl)}`;
    const { data } = await fetchJson(oembedUrl);
    const oembed = data as Record<string, unknown>;
    if (oembed.title) {
      metrics.title = String(oembed.title);
    }
  } catch {
    // oEmbed failed
  }

  // Strategy 2: Scrape the page
  try {
    const response = await fetchUrl(originalUrl);
    const html = response.body;
    const meta = extractMetadata(html);

    if (!metrics.title) {
      metrics.title = meta.ogTags['title'] || meta.ogTags['description'] || meta.title || null;
    }

    // TikTok embeds video data as JSON in script tags
    // Look for SIGI_STATE or __UNIVERSAL_DATA_FOR_REHYDRATION__
    const sigiMatch = html.match(/<script\s+id="SIGI_STATE"[^>]*>([\s\S]*?)<\/script>/);
    const universalMatch = html.match(/<script\s+id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/);

    const dataStr = sigiMatch?.[1] || universalMatch?.[1];
    if (dataStr) {
      try {
        const data = JSON.parse(dataStr);
        // Navigate the nested structure to find stats
        const stats = findNestedValue(data, 'stats') || findNestedValue(data, 'statsV2');
        if (stats && typeof stats === 'object') {
          const s = stats as Record<string, unknown>;
          metrics.views = parseMetricString(String(s['playCount'] ?? s['viewCount'] ?? ''));
          metrics.likes = parseMetricString(String(s['diggCount'] ?? s['likeCount'] ?? ''));
          metrics.shares = parseMetricString(String(s['shareCount'] ?? ''));
          metrics.comments = parseMetricString(String(s['commentCount'] ?? ''));
        }
      } catch {
        // JSON parse failed
      }
    }

    // Fallback: regex extraction from HTML
    if (metrics.views === null) {
      const viewsMatch = html.match(/"playCount":\s*(\d+)/) || html.match(/"viewCount":\s*(\d+)/);
      if (viewsMatch) metrics.views = parseInt(viewsMatch[1], 10);
    }
    if (metrics.likes === null) {
      const likesMatch = html.match(/"diggCount":\s*(\d+)/) || html.match(/"likeCount":\s*(\d+)/);
      if (likesMatch) metrics.likes = parseInt(likesMatch[1], 10);
    }
    if (metrics.shares === null) {
      const sharesMatch = html.match(/"shareCount":\s*(\d+)/);
      if (sharesMatch) metrics.shares = parseInt(sharesMatch[1], 10);
    }
    if (metrics.comments === null) {
      const commentsMatch = html.match(/"commentCount":\s*(\d+)/);
      if (commentsMatch) metrics.comments = parseInt(commentsMatch[1], 10);
    }
  } catch {
    // Page scraping failed
  }

  return metrics;
}

function findNestedValue(obj: unknown, key: string): unknown {
  if (obj === null || typeof obj !== 'object') return undefined;
  const record = obj as Record<string, unknown>;
  if (key in record) return record[key];
  for (const value of Object.values(record)) {
    const found = findNestedValue(value, key);
    if (found !== undefined) return found;
  }
  return undefined;
}
