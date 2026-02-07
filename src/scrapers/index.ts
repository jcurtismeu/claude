import { ParsedUrl, SocialMetrics } from '../types';
import { scrapeYouTube } from './platforms/youtube';
import { scrapeFacebook } from './platforms/facebook';
import { scrapeThreads } from './platforms/threads';
import { scrapeTikTok } from './platforms/tiktok';
import { scrapeX } from './platforms/x';
import { scrapeLinkedIn } from './platforms/linkedin';

export async function fetchMetrics(parsed: ParsedUrl): Promise<SocialMetrics> {
  switch (parsed.platform) {
    case 'youtube':
      return scrapeYouTube(parsed.postId, parsed.originalUrl);
    case 'facebook':
      return scrapeFacebook(parsed.postId, parsed.originalUrl);
    case 'threads':
      return scrapeThreads(parsed.postId, parsed.originalUrl);
    case 'tiktok':
      return scrapeTikTok(parsed.postId, parsed.originalUrl);
    case 'x':
      return scrapeX(parsed.postId, parsed.originalUrl);
    case 'linkedin':
      return scrapeLinkedIn(parsed.postId, parsed.originalUrl);
    default: {
      const _exhaustive: never = parsed.platform;
      throw new Error(`Unknown platform: ${_exhaustive}`);
    }
  }
}
