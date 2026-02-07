import { SocialMetrics } from '../../types';
import { fetchUrl } from '../http-client';
import { extractMetadata, parseMetricString } from '../html-parser';

/**
 * Fetch Threads post metrics.
 *
 * Strategy:
 * - Fetch the post page and extract from Open Graph tags and page content.
 * - Threads renders most content client-side, so data extraction is limited
 *   to what's in the initial HTML/meta tags.
 */
export async function scrapeThreads(postId: string, originalUrl: string): Promise<SocialMetrics> {
  const metrics: SocialMetrics = {
    platform: 'threads',
    postId,
    url: originalUrl,
    title: null,
    views: null,
    likes: null,
    shares: null,
    comments: null,
    fetchedAt: new Date().toISOString(),
  };

  try {
    const response = await fetchUrl(originalUrl);
    const html = response.body;
    const meta = extractMetadata(html);

    metrics.title = meta.ogTags['title'] || meta.ogTags['description'] || meta.title || null;

    // Threads may include interaction counts in meta description or page content
    const description = meta.ogTags['description'] || meta.metaTags['description'] || '';

    const likesMatch = description.match(/([\d,.]+[KMB]?)\s*(?:likes?)/i) ||
                       html.match(/([\d,.]+[KMB]?)\s*(?:likes?)/i);
    if (likesMatch) {
      metrics.likes = parseMetricString(likesMatch[1]);
    }

    const repliesMatch = description.match(/([\d,.]+[KMB]?)\s*(?:replies|comments?)/i) ||
                         html.match(/([\d,.]+[KMB]?)\s*(?:replies|comments?)/i);
    if (repliesMatch) {
      metrics.comments = parseMetricString(repliesMatch[1]);
    }

    // Try to extract from JSON data embedded in script tags
    const jsonDataMatch = html.match(/"like_count":\s*(\d+)/);
    if (jsonDataMatch) {
      metrics.likes = parseInt(jsonDataMatch[1], 10);
    }

    const replyCountMatch = html.match(/"reply_count":\s*(\d+)/) ||
                            html.match(/"text_post_app_reply_count":\s*(\d+)/);
    if (replyCountMatch) {
      metrics.comments = parseInt(replyCountMatch[1], 10);
    }

    const shareCountMatch = html.match(/"share_count":\s*(\d+)/) ||
                            html.match(/"repost_count":\s*(\d+)/);
    if (shareCountMatch) {
      metrics.shares = parseInt(shareCountMatch[1], 10);
    }
  } catch {
    // Threads scraping failed
  }

  return metrics;
}
