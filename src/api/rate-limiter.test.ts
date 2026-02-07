import { describe, it } from 'node:test';
import assert from 'node:assert';
import { RateLimiter } from './rate-limiter';

describe('RateLimiter', () => {
  it('allows requests within limit', () => {
    const limiter = new RateLimiter({ windowMs: 60000, maxRequests: 5 });
    const result = limiter.check('client-1');
    assert.strictEqual(result.allowed, true);
    assert.strictEqual(result.remaining, 4);
  });

  it('counts requests correctly', () => {
    const limiter = new RateLimiter({ windowMs: 60000, maxRequests: 3 });

    const r1 = limiter.check('client-1');
    assert.strictEqual(r1.allowed, true);
    assert.strictEqual(r1.remaining, 2);

    const r2 = limiter.check('client-1');
    assert.strictEqual(r2.allowed, true);
    assert.strictEqual(r2.remaining, 1);

    const r3 = limiter.check('client-1');
    assert.strictEqual(r3.allowed, true);
    assert.strictEqual(r3.remaining, 0);

    const r4 = limiter.check('client-1');
    assert.strictEqual(r4.allowed, false);
    assert.strictEqual(r4.remaining, 0);
  });

  it('tracks different clients independently', () => {
    const limiter = new RateLimiter({ windowMs: 60000, maxRequests: 2 });

    limiter.check('client-a');
    limiter.check('client-a');
    const blocked = limiter.check('client-a');
    assert.strictEqual(blocked.allowed, false);

    const other = limiter.check('client-b');
    assert.strictEqual(other.allowed, true);
    assert.strictEqual(other.remaining, 1);
  });

  it('provides correct resetAt timestamp', () => {
    const limiter = new RateLimiter({ windowMs: 60000, maxRequests: 5 });
    const before = Date.now();
    const result = limiter.check('client-1');
    assert.ok(result.resetAt >= before + 60000);
    assert.ok(result.resetAt <= before + 61000);
  });
});
