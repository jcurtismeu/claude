import http from 'node:http';
import { URL } from 'node:url';
import { parseUrl } from '../parsers/url-parser';
import { fetchMetrics } from '../scrapers/index';
import { RateLimiter } from './rate-limiter';
import { ApiResponse, SocialMetrics } from '../types';

const rateLimiter = new RateLimiter({
  windowMs: 60_000, // 1 minute
  maxRequests: 30,   // 30 requests per minute per IP
});

function getClientIp(req: http.IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function sendJson(res: http.ServerResponse, statusCode: number, data: unknown): void {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(body);
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    const MAX_BODY = 1024 * 10; // 10KB max

    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        req.destroy();
        reject(new Error('Request body too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
    req.on('error', reject);
  });
}

async function handleMetricsLookup(postUrl: string): Promise<ApiResponse<SocialMetrics>> {
  const parsed = parseUrl(postUrl);
  const metrics = await fetchMetrics(parsed);
  return { success: true, data: metrics };
}

async function handleBatchLookup(urls: string[]): Promise<ApiResponse<SocialMetrics[]>> {
  if (urls.length > 10) {
    return { success: false, error: 'Maximum 10 URLs per batch request' };
  }

  const results = await Promise.allSettled(
    urls.map(async (url) => {
      const parsed = parseUrl(url);
      return fetchMetrics(parsed);
    })
  );

  const metrics = results.map((result, i) => {
    if (result.status === 'fulfilled') {
      return result.value;
    }
    return {
      platform: 'youtube' as const,
      postId: '',
      url: urls[i],
      title: null,
      views: null,
      likes: null,
      shares: null,
      comments: null,
      fetchedAt: new Date().toISOString(),
      error: result.reason?.message || 'Failed to fetch metrics',
    } as SocialMetrics & { error: string };
  });

  return { success: true, data: metrics };
}

export function createServer(): http.Server {
  const server = http.createServer(async (req, res) => {
    // CORS preflight
    if (req.method === 'OPTIONS') {
      sendJson(res, 204, null);
      return;
    }

    // Rate limiting
    const clientIp = getClientIp(req);
    const rateCheck = rateLimiter.check(clientIp);
    res.setHeader('X-RateLimit-Remaining', rateCheck.remaining.toString());
    res.setHeader('X-RateLimit-Reset', new Date(rateCheck.resetAt).toISOString());

    if (!rateCheck.allowed) {
      sendJson(res, 429, {
        success: false,
        error: 'Rate limit exceeded. Try again later.',
        retryAfter: Math.ceil((rateCheck.resetAt - Date.now()) / 1000),
      });
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    try {
      // GET /api/metrics?url=<social_post_url>
      if (req.method === 'GET' && pathname === '/api/metrics') {
        const postUrl = url.searchParams.get('url');
        if (!postUrl) {
          sendJson(res, 400, { success: false, error: 'Missing required query parameter: url' });
          return;
        }
        const result = await handleMetricsLookup(postUrl);
        sendJson(res, 200, result);
        return;
      }

      // POST /api/metrics  { "url": "<social_post_url>" }
      if (req.method === 'POST' && pathname === '/api/metrics') {
        const body = await readBody(req);
        let parsed: { url?: string };
        try {
          parsed = JSON.parse(body);
        } catch {
          sendJson(res, 400, { success: false, error: 'Invalid JSON body' });
          return;
        }
        if (!parsed.url || typeof parsed.url !== 'string') {
          sendJson(res, 400, { success: false, error: 'Missing required field: url' });
          return;
        }
        const result = await handleMetricsLookup(parsed.url);
        sendJson(res, 200, result);
        return;
      }

      // POST /api/metrics/batch  { "urls": ["<url1>", "<url2>", ...] }
      if (req.method === 'POST' && pathname === '/api/metrics/batch') {
        const body = await readBody(req);
        let parsed: { urls?: string[] };
        try {
          parsed = JSON.parse(body);
        } catch {
          sendJson(res, 400, { success: false, error: 'Invalid JSON body' });
          return;
        }
        if (!Array.isArray(parsed.urls) || parsed.urls.some(u => typeof u !== 'string')) {
          sendJson(res, 400, { success: false, error: 'Missing required field: urls (array of strings)' });
          return;
        }
        if (parsed.urls.length === 0) {
          sendJson(res, 400, { success: false, error: 'urls array must not be empty' });
          return;
        }
        const result = await handleBatchLookup(parsed.urls);
        sendJson(res, 200, result);
        return;
      }

      // GET /api/platforms — list supported platforms
      if (req.method === 'GET' && pathname === '/api/platforms') {
        sendJson(res, 200, {
          success: true,
          data: {
            platforms: [
              { name: 'YouTube', id: 'youtube', exampleUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
              { name: 'Facebook', id: 'facebook', exampleUrl: 'https://www.facebook.com/user/posts/123456' },
              { name: 'Threads', id: 'threads', exampleUrl: 'https://www.threads.net/@user/post/ABC123' },
              { name: 'TikTok', id: 'tiktok', exampleUrl: 'https://www.tiktok.com/@user/video/1234567890' },
              { name: 'X (Twitter)', id: 'x', exampleUrl: 'https://x.com/user/status/1234567890' },
              { name: 'LinkedIn', id: 'linkedin', exampleUrl: 'https://www.linkedin.com/posts/user_activity-123' },
            ],
          },
        });
        return;
      }

      // GET /health
      if (req.method === 'GET' && pathname === '/health') {
        sendJson(res, 200, { status: 'ok', uptime: process.uptime() });
        return;
      }

      // GET / — API documentation
      if (req.method === 'GET' && pathname === '/') {
        sendJson(res, 200, {
          name: 'Social Metrics API',
          version: '1.0.0',
          endpoints: {
            'GET /api/metrics?url=<post_url>': 'Fetch metrics for a single social media post',
            'POST /api/metrics': 'Fetch metrics (JSON body: { "url": "<post_url>" })',
            'POST /api/metrics/batch': 'Fetch metrics for multiple posts (JSON body: { "urls": [...] }, max 10)',
            'GET /api/platforms': 'List supported platforms with example URLs',
            'GET /health': 'Health check',
          },
          rateLimit: '30 requests per minute per IP',
        });
        return;
      }

      sendJson(res, 404, { success: false, error: 'Not found' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Internal server error';
      sendJson(res, 400, { success: false, error: message });
    }
  });

  return server;
}
