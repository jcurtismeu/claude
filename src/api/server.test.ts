import { describe, it, after } from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import { createServer } from './server';

function request(
  server: http.Server,
  options: { method: string; path: string; body?: string }
): Promise<{ statusCode: number; body: string; json: () => unknown }> {
  return new Promise((resolve, reject) => {
    const address = server.address() as { port: number };
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: address.port,
        path: options.path,
        method: options.method,
        headers: {
          'Content-Type': 'application/json',
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => {
          const body = Buffer.concat(chunks).toString('utf-8');
          resolve({
            statusCode: res.statusCode || 0,
            body,
            json: () => JSON.parse(body),
          });
        });
      }
    );
    req.on('error', reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

describe('API Server', () => {
  const server = createServer();

  // Use port 0 to get a random available port
  server.listen(0, '127.0.0.1');

  after(() => {
    server.close();
  });

  it('GET / returns API documentation', async () => {
    const res = await request(server, { method: 'GET', path: '/' });
    assert.strictEqual(res.statusCode, 200);
    const data = res.json() as Record<string, unknown>;
    assert.strictEqual(data['name'], 'Social Metrics API');
    assert.ok(data['endpoints']);
  });

  it('GET /health returns ok', async () => {
    const res = await request(server, { method: 'GET', path: '/health' });
    assert.strictEqual(res.statusCode, 200);
    const data = res.json() as Record<string, string>;
    assert.strictEqual(data['status'], 'ok');
  });

  it('GET /api/platforms returns supported platforms', async () => {
    const res = await request(server, { method: 'GET', path: '/api/platforms' });
    assert.strictEqual(res.statusCode, 200);
    const data = res.json() as { success: boolean; data: { platforms: unknown[] } };
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.data.platforms.length, 6);
  });

  it('GET /api/metrics without url returns 400', async () => {
    const res = await request(server, { method: 'GET', path: '/api/metrics' });
    assert.strictEqual(res.statusCode, 400);
    const data = res.json() as { success: boolean; error: string };
    assert.strictEqual(data.success, false);
    assert.ok(data.error.includes('url'));
  });

  it('GET /api/metrics with invalid url returns 400', async () => {
    const res = await request(server, {
      method: 'GET',
      path: '/api/metrics?url=https://example.com/not-a-social-post',
    });
    assert.strictEqual(res.statusCode, 400);
    const data = res.json() as { success: boolean; error: string };
    assert.strictEqual(data.success, false);
  });

  it('POST /api/metrics with invalid JSON returns 400', async () => {
    const res = await request(server, {
      method: 'POST',
      path: '/api/metrics',
      body: 'not json',
    });
    assert.strictEqual(res.statusCode, 400);
    const data = res.json() as { success: boolean; error: string };
    assert.strictEqual(data.success, false);
  });

  it('POST /api/metrics without url field returns 400', async () => {
    const res = await request(server, {
      method: 'POST',
      path: '/api/metrics',
      body: JSON.stringify({ wrong: 'field' }),
    });
    assert.strictEqual(res.statusCode, 400);
    const data = res.json() as { success: boolean; error: string };
    assert.strictEqual(data.success, false);
  });

  it('POST /api/metrics/batch with empty urls returns 400', async () => {
    const res = await request(server, {
      method: 'POST',
      path: '/api/metrics/batch',
      body: JSON.stringify({ urls: [] }),
    });
    assert.strictEqual(res.statusCode, 400);
  });

  it('POST /api/metrics/batch without urls returns 400', async () => {
    const res = await request(server, {
      method: 'POST',
      path: '/api/metrics/batch',
      body: JSON.stringify({ notUrls: true }),
    });
    assert.strictEqual(res.statusCode, 400);
  });

  it('returns 404 for unknown routes', async () => {
    const res = await request(server, { method: 'GET', path: '/unknown' });
    assert.strictEqual(res.statusCode, 404);
  });

  it('includes rate limit headers', async () => {
    const address = server.address() as { port: number };
    const res = await new Promise<http.IncomingMessage>((resolve, reject) => {
      const req = http.request(
        { hostname: '127.0.0.1', port: address.port, path: '/health', method: 'GET' },
        resolve
      );
      req.on('error', reject);
      req.end();
    });
    // Consume the body
    for await (const _ of res) { /* drain */ }
    assert.ok(res.headers['x-ratelimit-remaining'] !== undefined);
    assert.ok(res.headers['x-ratelimit-reset'] !== undefined);
  });
});
