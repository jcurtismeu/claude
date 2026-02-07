import { SocialMetrics } from '../../types';
import { fetchUrl } from '../http-client';
import { extractMetadata, parseMetricString } from '../html-parser';

/**
 * Fetch Facebook post metrics.
 *
 * Strategy:
 * - Fetch the post page and extract from Open Graph tags and page content.
 * - Facebook heavily restricts scraping, so metrics may be limited.
 */
export async function scrapeFacebook(postId: string, originalUrl: string): Promise<SocialMetrics> {
  const metrics: SocialMetrics = {
    platform: 'facebook',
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

    // Try to extract metrics from page content
    // Facebook sometimes includes reaction/share counts in the HTML
    const likesMatch = html.match(/(\d[\d,.]*)\s*(?:likes?|reactions?)/i);
    if (likesMatch) {
      metrics.likes = parseMetricString(likesMatch[1]);
    }

    const sharesMatch = html.match(/(\d[\d,.]*)\s*shares?/i);
    if (sharesMatch) {
      metrics.shares = parseMetricString(sharesMatch[1]);
    }

    const commentsMatch = html.match(/(\d[\d,.]*)\s*comments?/i);
    if (commentsMatch) {
      metrics.comments = parseMetricString(commentsMatch[1]);
    }

    const viewsMatch = html.match(/(\d[\d,.]*)\s*views?/i);
    if (viewsMatch) {
      metrics.views = parseMetricString(viewsMatch[1]);
    }

    // Try JSON-LD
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
    // Facebook scraping is unreliable; return what we have
  }

  return metrics;
}
