import https from 'node:https';
import http from 'node:http';
import { URL } from 'node:url';
import zlib from 'node:zlib';

export interface FetchOptions {
  headers?: Record<string, string>;
  followRedirects?: boolean;
  maxRedirects?: number;
  timeoutMs?: number;
}

export interface FetchResponse {
  statusCode: number;
  headers: http.IncomingHttpHeaders;
  body: string;
  finalUrl: string;
}

const DEFAULT_HEADERS: Record<string, string> = {
  'User-Agent': 'Mozilla/5.0 (compatible; SocialMetricsBot/1.0)',
  'Accept': 'text/html,application/xhtml+xml,application/json,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
  'Accept-Encoding': 'gzip, deflate',
};

export function fetchUrl(urlStr: string, options: FetchOptions = {}): Promise<FetchResponse> {
  const {
    headers = {},
    followRedirects = true,
    maxRedirects = 5,
    timeoutMs = 15000,
  } = options;

  return new Promise((resolve, reject) => {
    let redirectCount = 0;

    function doRequest(currentUrl: string): void {
      let parsed: URL;
      try {
        parsed = new URL(currentUrl);
      } catch {
        reject(new Error(`Invalid URL: ${currentUrl}`));
        return;
      }

      const isHttps = parsed.protocol === 'https:';
      const client = isHttps ? https : http;

      const requestOptions: https.RequestOptions = {
        hostname: parsed.hostname,
        port: parsed.port || (isHttps ? 443 : 80),
        path: parsed.pathname + parsed.search,
        method: 'GET',
        headers: { ...DEFAULT_HEADERS, ...headers },
        timeout: timeoutMs,
      };

      const req = client.request(requestOptions, (res) => {
        // Handle redirects
        if (
          followRedirects &&
          res.statusCode &&
          res.statusCode >= 300 &&
          res.statusCode < 400 &&
          res.headers.location
        ) {
          redirectCount++;
          if (redirectCount > maxRedirects) {
            reject(new Error(`Too many redirects (max ${maxRedirects})`));
            return;
          }
          const redirectUrl = new URL(res.headers.location, currentUrl).toString();
          doRequest(redirectUrl);
          return;
        }

        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          const buffer = Buffer.concat(chunks);
          const encoding = res.headers['content-encoding'];

          if (encoding === 'gzip') {
            zlib.gunzip(buffer, (err, decoded) => {
              if (err) {
                // Try to use the raw buffer if decompression fails
                resolve({
                  statusCode: res.statusCode || 0,
                  headers: res.headers,
                  body: buffer.toString('utf-8'),
                  finalUrl: currentUrl,
                });
              } else {
                resolve({
                  statusCode: res.statusCode || 0,
                  headers: res.headers,
                  body: decoded.toString('utf-8'),
                  finalUrl: currentUrl,
                });
              }
            });
          } else if (encoding === 'deflate') {
            zlib.inflate(buffer, (err, decoded) => {
              if (err) {
                resolve({
                  statusCode: res.statusCode || 0,
                  headers: res.headers,
                  body: buffer.toString('utf-8'),
                  finalUrl: currentUrl,
                });
              } else {
                resolve({
                  statusCode: res.statusCode || 0,
                  headers: res.headers,
                  body: decoded.toString('utf-8'),
                  finalUrl: currentUrl,
                });
              }
            });
          } else {
            resolve({
              statusCode: res.statusCode || 0,
              headers: res.headers,
              body: buffer.toString('utf-8'),
              finalUrl: currentUrl,
            });
          }
        });
        res.on('error', reject);
      });

      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error(`Request timeout after ${timeoutMs}ms`));
      });
      req.end();
    }

    doRequest(urlStr);
  });
}

export function fetchJson(url: string, options: FetchOptions = {}): Promise<{ statusCode: number; data: unknown }> {
  return fetchUrl(url, {
    ...options,
    headers: {
      ...options.headers,
      'Accept': 'application/json',
    },
  }).then((res) => {
    try {
      return { statusCode: res.statusCode, data: JSON.parse(res.body) };
    } catch {
      throw new Error(`Failed to parse JSON response from ${url}`);
    }
  });
}
