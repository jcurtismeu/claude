import { SocialMetrics } from '../../types';
import { fetchUrl, fetchJson } from '../http-client';
import { extractMetadata, parseMetricString } from '../html-parser';

/**
 * Fetch YouTube video metrics.
 *
 * Strategy:
 * 1. Use oEmbed API for basic info (title, author)
 * 2. Fetch the watch page and extract metrics from:
 *    - JSON-LD structured data
 *    - Meta tags (og:title, etc.)
 *    - Inline JSON data in page scripts
 */
export async function scrapeYouTube(videoId: string, originalUrl: string): Promise<SocialMetrics> {
  const metrics: SocialMetrics = {
    platform: 'youtube',
    postId: videoId,
    url: originalUrl,
    title: null,
    views: null,
    likes: null,
    shares: null,
    comments: null,
    fetchedAt: new Date().toISOString(),
  };

  // Strategy 1: oEmbed for title
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
    const { data } = await fetchJson(oembedUrl);
    const oembed = data as Record<string, unknown>;
    if (oembed.title) {
      metrics.title = String(oembed.title);
    }
  } catch {
    // oEmbed failed, continue with page scraping
  }

  // Strategy 2: Scrape the watch page
  try {
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const response = await fetchUrl(watchUrl);
    const html = response.body;
    const meta = extractMetadata(html);

    if (!metrics.title) {
      metrics.title = meta.ogTags['title'] || meta.title || null;
    }

    // Extract view count from meta tags
    // YouTube puts "X views" in the og:description or in interactionCount
    for (const jsonLd of meta.jsonLd) {
      if (jsonLd['@type'] === 'VideoObject') {
        const interactionStats = jsonLd['interactionStatistic'];
        if (Array.isArray(interactionStats)) {
          for (const stat of interactionStats) {
            const typedStat = stat as Record<string, unknown>;
            const type = String(typedStat['interactionType'] || '');
            const count = typedStat['userInteractionCount'];
            if (type.includes('Watch') || type.includes('View')) {
              metrics.views = typeof count === 'number' ? count : parseMetricString(String(count));
            } else if (type.includes('Like')) {
              metrics.likes = typeof count === 'number' ? count : parseMetricString(String(count));
            } else if (type.includes('Comment')) {
              metrics.comments = typeof count === 'number' ? count : parseMetricString(String(count));
            }
          }
        }
        // Single interactionCount
        if (jsonLd['interactionCount'] !== undefined) {
          metrics.views = parseMetricString(String(jsonLd['interactionCount']));
        }
      }
    }

    // Fallback: try extracting from page script data
    if (metrics.views === null) {
      const viewMatch = html.match(/"viewCount":\s*"(\d+)"/);
      if (viewMatch) {
        metrics.views = parseInt(viewMatch[1], 10);
      }
    }
    if (metrics.likes === null) {
      // YouTube hides exact like counts but may include approximate in accessibility text
      const likeMatch = html.match(/"likeCount":\s*"?(\d+)"?/) ||
                        html.match(/like this video along with ([\d,]+) other people/);
      if (likeMatch) {
        metrics.likes = parseInt(likeMatch[1].replace(/,/g, ''), 10);
      }
    }
    if (metrics.comments === null) {
      const commentMatch = html.match(/"commentCount":\s*"?(\d+)"?/);
      if (commentMatch) {
        metrics.comments = parseInt(commentMatch[1], 10);
      }
    }
  } catch {
    // Page scraping failed
  }

  return metrics;
}
