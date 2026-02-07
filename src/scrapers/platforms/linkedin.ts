import { SocialMetrics } from '../../types';
import { fetchUrl } from '../http-client';
import { extractMetadata, parseMetricString } from '../html-parser';

/**
 * Fetch LinkedIn post metrics.
 *
 * Strategy:
 * - Fetch the post page and extract from Open Graph tags and page content.
 * - LinkedIn heavily restricts scraping; results may be limited to title/description.
 */
export async function scrapeLinkedIn(postId: string, originalUrl: string): Promise<SocialMetrics> {
  const metrics: SocialMetrics = {
    platform: 'linkedin',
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
    const response = await fetchUrl(originalUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      },
    });
    const html = response.body;
    const meta = extractMetadata(html);

    metrics.title = meta.ogTags['title'] || meta.title || null;

    // LinkedIn sometimes includes interaction counts in embedded data
    const likesMatch = html.match(/"numLikes":\s*(\d+)/) ||
                       html.match(/"likeCount":\s*(\d+)/) ||
                       html.match(/([\d,.]+)\s*(?:likes?|reactions?)/i);
    if (likesMatch) {
      metrics.likes = parseMetricString(likesMatch[1]);
    }

    const commentsMatch = html.match(/"numComments":\s*(\d+)/) ||
                          html.match(/"commentCount":\s*(\d+)/) ||
                          html.match(/([\d,.]+)\s*comments?/i);
    if (commentsMatch) {
      metrics.comments = parseMetricString(commentsMatch[1]);
    }

    const sharesMatch = html.match(/"numShares":\s*(\d+)/) ||
                        html.match(/"shareCount":\s*(\d+)/) ||
                        html.match(/([\d,.]+)\s*(?:shares?|reposts?)/i);
    if (sharesMatch) {
      metrics.shares = parseMetricString(sharesMatch[1]);
    }

    const viewsMatch = html.match(/"numImpressions":\s*(\d+)/) ||
                       html.match(/"viewCount":\s*(\d+)/) ||
                       html.match(/([\d,.]+)\s*views?/i);
    if (viewsMatch) {
      metrics.views = parseMetricString(viewsMatch[1]);
    }

    // Try JSON-LD structured data
    for (const jsonLd of meta.jsonLd) {
      const interaction = jsonLd['interactionStatistic'] as Record<string, unknown>[] | undefined;
      if (Array.isArray(interaction)) {
        for (const stat of interaction) {
          const type = String(stat['interactionType'] || '');
          const count = stat['userInteractionCount'];
          if (type.includes('Like')) {
            metrics.likes = metrics.likes || parseMetricString(String(count));
          } else if (type.includes('Share')) {
            metrics.shares = metrics.shares || parseMetricString(String(count));
          } else if (type.includes('Comment')) {
            metrics.comments = metrics.comments || parseMetricString(String(count));
          }
        }
      }
    }
  } catch {
    // LinkedIn scraping is unreliable
  }

  return metrics;
}
