import { SocialMetrics } from '../../types';
import { fetchUrl } from '../http-client';
import { extractMetadata, parseMetricString } from '../html-parser';

/**
 * Fetch X (Twitter) post metrics.
 *
 * Strategy:
 * - Use the syndication/status endpoint for public tweet data
 * - Fall back to page scraping for metadata from meta tags
 * - X/Twitter heavily restricts scraping; metrics may be limited
 */
export async function scrapeX(tweetId: string, originalUrl: string): Promise<SocialMetrics> {
  const metrics: SocialMetrics = {
    platform: 'x',
    postId: tweetId,
    url: originalUrl,
    title: null,
    views: null,
    likes: null,
    shares: null,
    comments: null,
    fetchedAt: new Date().toISOString(),
  };

  // Strategy 1: Try the syndication API (used by embedded tweets)
  try {
    const syndicationUrl = `https://cdn.syndication.twimg.com/tweet-result?id=${tweetId}&token=0`;
    const response = await fetchUrl(syndicationUrl, {
      headers: {
        'Accept': 'application/json',
      },
    });
    if (response.statusCode === 200) {
      const data = JSON.parse(response.body) as Record<string, unknown>;
      metrics.title = typeof data['text'] === 'string' ? data['text'] : null;

      if (typeof data['favorite_count'] === 'number') {
        metrics.likes = data['favorite_count'];
      }
      if (typeof data['conversation_count'] === 'number') {
        metrics.comments = data['conversation_count'];
      }
      if (typeof data['retweet_count'] === 'number') {
        metrics.shares = data['retweet_count'];
      }
      if (typeof data['views_count'] === 'number') {
        metrics.views = data['views_count'];
      }
      // Some responses have string counts
      if (metrics.likes === null && data['favorite_count'] !== undefined) {
        metrics.likes = parseMetricString(String(data['favorite_count']));
      }
    }
  } catch {
    // Syndication API failed
  }

  // Strategy 2: Try the publish.twitter.com oEmbed
  try {
    const oembedUrl = `https://publish.twitter.com/oembed?url=https://twitter.com/i/status/${tweetId}&format=json`;
    const response = await fetchUrl(oembedUrl, {
      headers: { 'Accept': 'application/json' },
    });
    if (response.statusCode === 200) {
      const data = JSON.parse(response.body) as Record<string, unknown>;
      if (!metrics.title && typeof data['html'] === 'string') {
        // Extract text from the embedded HTML
        const textMatch = (data['html'] as string).match(/<p[^>]*>([\s\S]*?)<\/p>/);
        if (textMatch) {
          metrics.title = textMatch[1].replace(/<[^>]+>/g, '').trim();
        }
      }
    }
  } catch {
    // oEmbed failed
  }

  // Strategy 3: Fall back to page scraping
  if (!metrics.title) {
    try {
      const pageUrl = `https://x.com/i/status/${tweetId}`;
      const response = await fetchUrl(pageUrl);
      const meta = extractMetadata(response.body);
      metrics.title = meta.ogTags['title'] || meta.ogTags['description'] || meta.title || null;
    } catch {
      // Page scraping failed
    }
  }

  return metrics;
}
