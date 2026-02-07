import { describe, it } from 'node:test';
import assert from 'node:assert';
import { parseUrl, identifyPlatform } from './url-parser';

describe('parseUrl', () => {
  describe('YouTube', () => {
    it('parses standard watch URL', () => {
      const result = parseUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
      assert.strictEqual(result.platform, 'youtube');
      assert.strictEqual(result.postId, 'dQw4w9WgXcQ');
    });

    it('parses short URL', () => {
      const result = parseUrl('https://youtu.be/dQw4w9WgXcQ');
      assert.strictEqual(result.platform, 'youtube');
      assert.strictEqual(result.postId, 'dQw4w9WgXcQ');
    });

    it('parses shorts URL', () => {
      const result = parseUrl('https://www.youtube.com/shorts/abc123');
      assert.strictEqual(result.platform, 'youtube');
      assert.strictEqual(result.postId, 'abc123');
    });

    it('parses embed URL', () => {
      const result = parseUrl('https://www.youtube.com/embed/dQw4w9WgXcQ');
      assert.strictEqual(result.platform, 'youtube');
      assert.strictEqual(result.postId, 'dQw4w9WgXcQ');
    });

    it('parses URL without www', () => {
      const result = parseUrl('https://youtube.com/watch?v=test123');
      assert.strictEqual(result.platform, 'youtube');
      assert.strictEqual(result.postId, 'test123');
    });
  });

  describe('Facebook', () => {
    it('parses posts URL', () => {
      const result = parseUrl('https://www.facebook.com/username/posts/123456');
      assert.strictEqual(result.platform, 'facebook');
      assert.strictEqual(result.postId, '123456');
    });

    it('parses videos URL', () => {
      const result = parseUrl('https://www.facebook.com/username/videos/789012');
      assert.strictEqual(result.platform, 'facebook');
      assert.strictEqual(result.postId, '789012');
    });

    it('parses reel URL', () => {
      const result = parseUrl('https://www.facebook.com/reel/123456');
      assert.strictEqual(result.platform, 'facebook');
      assert.strictEqual(result.postId, '123456');
    });

    it('parses watch URL', () => {
      const result = parseUrl('https://www.facebook.com/watch/?v=123456');
      assert.strictEqual(result.platform, 'facebook');
      assert.strictEqual(result.postId, '123456');
    });
  });

  describe('Threads', () => {
    it('parses standard post URL', () => {
      const result = parseUrl('https://www.threads.net/@username/post/ABC123');
      assert.strictEqual(result.platform, 'threads');
      assert.strictEqual(result.postId, 'ABC123');
    });

    it('parses short URL format', () => {
      const result = parseUrl('https://www.threads.net/t/ABC123');
      assert.strictEqual(result.platform, 'threads');
      assert.strictEqual(result.postId, 'ABC123');
    });
  });

  describe('TikTok', () => {
    it('parses standard video URL', () => {
      const result = parseUrl('https://www.tiktok.com/@user/video/1234567890');
      assert.strictEqual(result.platform, 'tiktok');
      assert.strictEqual(result.postId, '1234567890');
    });

    it('parses short URL', () => {
      const result = parseUrl('https://www.tiktok.com/t/ZTRxyz');
      assert.strictEqual(result.platform, 'tiktok');
      assert.strictEqual(result.postId, 'ZTRxyz');
    });

    it('parses vm.tiktok.com short link', () => {
      const result = parseUrl('https://vm.tiktok.com/ZMRxyz');
      assert.strictEqual(result.platform, 'tiktok');
      assert.strictEqual(result.postId, 'ZMRxyz');
    });
  });

  describe('X (Twitter)', () => {
    it('parses x.com status URL', () => {
      const result = parseUrl('https://x.com/username/status/1234567890');
      assert.strictEqual(result.platform, 'x');
      assert.strictEqual(result.postId, '1234567890');
    });

    it('parses twitter.com status URL', () => {
      const result = parseUrl('https://twitter.com/username/status/1234567890');
      assert.strictEqual(result.platform, 'x');
      assert.strictEqual(result.postId, '1234567890');
    });
  });

  describe('LinkedIn', () => {
    it('parses posts URL', () => {
      const result = parseUrl('https://www.linkedin.com/posts/user_activity-123456');
      assert.strictEqual(result.platform, 'linkedin');
      assert.strictEqual(result.postId, 'user_activity-123456');
    });

    it('parses feed update URL', () => {
      const result = parseUrl('https://www.linkedin.com/feed/update/urn:li:activity:123456');
      assert.strictEqual(result.platform, 'linkedin');
      assert.strictEqual(result.postId, 'urn:li:activity:123456');
    });
  });

  describe('error handling', () => {
    it('throws on unsupported URL', () => {
      assert.throws(() => parseUrl('https://example.com/post/123'), /Unsupported URL/);
    });

    it('throws on invalid URL', () => {
      assert.throws(() => parseUrl('not a url at all ???'), /Invalid URL/);
    });

    it('adds https:// if missing protocol', () => {
      const result = parseUrl('www.youtube.com/watch?v=test123');
      assert.strictEqual(result.platform, 'youtube');
      assert.strictEqual(result.postId, 'test123');
    });
  });
});

describe('identifyPlatform', () => {
  it('returns platform for valid URL', () => {
    assert.strictEqual(identifyPlatform('https://www.youtube.com/watch?v=abc'), 'youtube');
    assert.strictEqual(identifyPlatform('https://x.com/user/status/123'), 'x');
  });

  it('returns null for unsupported URL', () => {
    assert.strictEqual(identifyPlatform('https://example.com'), null);
  });
});
