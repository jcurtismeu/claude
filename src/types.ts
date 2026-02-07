export type Platform = 'youtube' | 'facebook' | 'threads' | 'tiktok' | 'x' | 'linkedin';

export interface ParsedUrl {
  platform: Platform;
  postId: string;
  originalUrl: string;
}

export interface SocialMetrics {
  platform: Platform;
  postId: string;
  url: string;
  title: string | null;
  views: number | null;
  likes: number | null;
  shares: number | null;
  comments: number | null;
  fetchedAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface RateLimitInfo {
  remaining: number;
  resetAt: number;
}
