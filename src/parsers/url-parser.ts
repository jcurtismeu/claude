import { Platform, ParsedUrl } from '../types';

interface PlatformPattern {
  platform: Platform;
  patterns: RegExp[];
  extractId: (url: URL, match: RegExpMatchArray) => string | null;
}

const platformPatterns: PlatformPattern[] = [
  {
    platform: 'youtube',
    patterns: [
      /^(?:www\.)?youtube\.com\/watch/,
      /^(?:www\.)?youtube\.com\/shorts\/[\w-]+/,
      /^youtu\.be\/[\w-]+/,
      /^(?:www\.)?youtube\.com\/embed\/[\w-]+/,
    ],
    extractId: (url: URL, _match: RegExpMatchArray): string | null => {
      if (url.hostname === 'youtu.be') {
        return url.pathname.slice(1) || null;
      }
      if (url.pathname.startsWith('/shorts/')) {
        return url.pathname.split('/')[2] || null;
      }
      if (url.pathname.startsWith('/embed/')) {
        return url.pathname.split('/')[2] || null;
      }
      return url.searchParams.get('v');
    },
  },
  {
    platform: 'facebook',
    patterns: [
      /^(?:www\.)?facebook\.com\/.+\/(?:posts|videos|photos)\//,
      /^(?:www\.)?facebook\.com\/(?:watch|reel)\//,
      /^(?:www\.)?facebook\.com\/photo(?:\.php)?\?/,
      /^(?:www\.)?facebook\.com\/permalink\.php/,
      /^(?:www\.)?fb\.watch\//,
    ],
    extractId: (url: URL, _match: RegExpMatchArray): string | null => {
      // Facebook post IDs can be extracted from various URL formats
      const pathParts = url.pathname.split('/').filter(Boolean);

      // /username/posts/ID or /username/videos/ID
      const postTypeIndex = pathParts.findIndex(p => ['posts', 'videos', 'photos'].includes(p));
      if (postTypeIndex !== -1 && pathParts[postTypeIndex + 1]) {
        return pathParts[postTypeIndex + 1];
      }

      // /watch/?v=ID or /reel/ID
      if (pathParts[0] === 'watch') {
        return url.searchParams.get('v') || null;
      }
      if (pathParts[0] === 'reel' && pathParts[1]) {
        return pathParts[1];
      }

      // /permalink.php?story_fbid=ID
      const storyId = url.searchParams.get('story_fbid');
      if (storyId) return storyId;

      // /photo.php?fbid=ID
      const fbid = url.searchParams.get('fbid');
      if (fbid) return fbid;

      // fb.watch short URLs
      if (url.hostname === 'fb.watch') {
        return pathParts[0] || null;
      }

      return pathParts[pathParts.length - 1] || null;
    },
  },
  {
    platform: 'threads',
    patterns: [
      /^(?:www\.)?threads\.net\/@[\w.]+\/post\/[\w-]+/,
      /^(?:www\.)?threads\.net\/t\/[\w-]+/,
    ],
    extractId: (url: URL, _match: RegExpMatchArray): string | null => {
      const pathParts = url.pathname.split('/').filter(Boolean);
      // /@user/post/ID
      const postIndex = pathParts.indexOf('post');
      if (postIndex !== -1 && pathParts[postIndex + 1]) {
        return pathParts[postIndex + 1];
      }
      // /t/ID
      if (pathParts[0] === 't' && pathParts[1]) {
        return pathParts[1];
      }
      return null;
    },
  },
  {
    platform: 'tiktok',
    patterns: [
      /^(?:www\.)?tiktok\.com\/@[\w.]+\/video\/\d+/,
      /^(?:www\.)?tiktok\.com\/t\/[\w]+/,
      /^vm\.tiktok\.com\/[\w]+/,
    ],
    extractId: (url: URL, _match: RegExpMatchArray): string | null => {
      const pathParts = url.pathname.split('/').filter(Boolean);
      // /@user/video/ID
      const videoIndex = pathParts.indexOf('video');
      if (videoIndex !== -1 && pathParts[videoIndex + 1]) {
        return pathParts[videoIndex + 1];
      }
      // /t/ID or short URL
      if (pathParts[0] === 't' && pathParts[1]) {
        return pathParts[1];
      }
      // vm.tiktok.com short links
      if (url.hostname === 'vm.tiktok.com') {
        return pathParts[0] || null;
      }
      return null;
    },
  },
  {
    platform: 'x',
    patterns: [
      /^(?:www\.)?(?:twitter\.com|x\.com)\/\w+\/status\/\d+/,
    ],
    extractId: (url: URL, _match: RegExpMatchArray): string | null => {
      const pathParts = url.pathname.split('/').filter(Boolean);
      const statusIndex = pathParts.indexOf('status');
      if (statusIndex !== -1 && pathParts[statusIndex + 1]) {
        return pathParts[statusIndex + 1];
      }
      return null;
    },
  },
  {
    platform: 'linkedin',
    patterns: [
      /^(?:www\.)?linkedin\.com\/(?:posts|feed\/update)/,
      /^(?:www\.)?linkedin\.com\/pulse\//,
    ],
    extractId: (url: URL, _match: RegExpMatchArray): string | null => {
      const pathParts = url.pathname.split('/').filter(Boolean);
      // /posts/username_activityID or /feed/update/urn:li:activity:ID
      if (pathParts[0] === 'posts' && pathParts[1]) {
        return pathParts[1];
      }
      if (pathParts[0] === 'feed' && pathParts[1] === 'update' && pathParts[2]) {
        return decodeURIComponent(pathParts[2]);
      }
      if (pathParts[0] === 'pulse' && pathParts[1]) {
        return pathParts.slice(1).join('/');
      }
      return null;
    },
  },
];

export function parseUrl(rawUrl: string): ParsedUrl {
  let url: URL;
  try {
    // Add protocol if missing
    const normalized = rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`;
    url = new URL(normalized);
  } catch {
    throw new Error(`Invalid URL: ${rawUrl}`);
  }

  const hostAndPath = `${url.hostname}${url.pathname}${url.search}`;

  for (const { platform, patterns, extractId } of platformPatterns) {
    for (const pattern of patterns) {
      const match = hostAndPath.match(pattern);
      if (match) {
        const postId = extractId(url, match);
        if (postId) {
          return {
            platform,
            postId,
            originalUrl: url.toString(),
          };
        }
      }
    }
  }

  throw new Error(
    `Unsupported URL. Supported platforms: YouTube, Facebook, Threads, TikTok, X (Twitter), LinkedIn`
  );
}

export function identifyPlatform(rawUrl: string): Platform | null {
  try {
    return parseUrl(rawUrl).platform;
  } catch {
    return null;
  }
}
