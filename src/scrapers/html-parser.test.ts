import { describe, it } from 'node:test';
import assert from 'node:assert';
import { extractMetadata, parseMetricString } from './html-parser';

describe('extractMetadata', () => {
  it('extracts Open Graph tags', () => {
    const html = `
      <html><head>
        <meta property="og:title" content="Test Title">
        <meta property="og:description" content="Test Description">
      </head><body></body></html>
    `;
    const meta = extractMetadata(html);
    assert.strictEqual(meta.ogTags['title'], 'Test Title');
    assert.strictEqual(meta.ogTags['description'], 'Test Description');
  });

  it('extracts OG tags with reversed attribute order', () => {
    const html = `<meta content="Reversed Title" property="og:title">`;
    const meta = extractMetadata(html);
    assert.strictEqual(meta.ogTags['title'], 'Reversed Title');
  });

  it('extracts meta name tags', () => {
    const html = `<meta name="description" content="Page description">`;
    const meta = extractMetadata(html);
    assert.strictEqual(meta.metaTags['description'], 'Page description');
  });

  it('extracts title tag', () => {
    const html = `<html><head><title>My Page Title</title></head></html>`;
    const meta = extractMetadata(html);
    assert.strictEqual(meta.title, 'My Page Title');
  });

  it('extracts JSON-LD', () => {
    const html = `
      <script type="application/ld+json">
        {"@type": "VideoObject", "name": "Test Video", "interactionCount": "12345"}
      </script>
    `;
    const meta = extractMetadata(html);
    assert.strictEqual(meta.jsonLd.length, 1);
    assert.strictEqual(meta.jsonLd[0]['@type'], 'VideoObject');
    assert.strictEqual(meta.jsonLd[0]['interactionCount'], '12345');
  });

  it('handles multiple JSON-LD blocks', () => {
    const html = `
      <script type="application/ld+json">{"@type": "Article"}</script>
      <script type="application/ld+json">{"@type": "Organization"}</script>
    `;
    const meta = extractMetadata(html);
    assert.strictEqual(meta.jsonLd.length, 2);
  });

  it('skips malformed JSON-LD', () => {
    const html = `<script type="application/ld+json">not valid json</script>`;
    const meta = extractMetadata(html);
    assert.strictEqual(meta.jsonLd.length, 0);
  });

  it('decodes HTML entities', () => {
    const html = `<meta property="og:title" content="Tom &amp; Jerry&#39;s &quot;Show&quot;">`;
    const meta = extractMetadata(html);
    assert.strictEqual(meta.ogTags['title'], 'Tom & Jerry\'s "Show"');
  });
});

describe('parseMetricString', () => {
  it('parses plain numbers', () => {
    assert.strictEqual(parseMetricString('12345'), 12345);
  });

  it('parses numbers with commas', () => {
    assert.strictEqual(parseMetricString('1,234,567'), 1234567);
  });

  it('parses K suffix', () => {
    assert.strictEqual(parseMetricString('1.5K'), 1500);
  });

  it('parses M suffix', () => {
    assert.strictEqual(parseMetricString('2.3M'), 2300000);
  });

  it('parses B suffix', () => {
    assert.strictEqual(parseMetricString('1B'), 1000000000);
  });

  it('handles lowercase suffixes', () => {
    assert.strictEqual(parseMetricString('500k'), 500000);
  });

  it('returns null for empty input', () => {
    assert.strictEqual(parseMetricString(null), null);
    assert.strictEqual(parseMetricString(undefined), null);
    assert.strictEqual(parseMetricString(''), null);
  });

  it('returns null for non-numeric strings', () => {
    assert.strictEqual(parseMetricString('no numbers here'), null);
  });

  it('extracts number from text', () => {
    assert.strictEqual(parseMetricString('15K views'), 15000);
  });
});
