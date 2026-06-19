import { describe, it, expect } from 'vitest';
import { escapeHtml } from '@/lib/html/escapeHtml';

describe('escapeHtml', () => {
  it('escapes all five HTML-significant characters', () => {
    expect(escapeHtml('& < > " \'')).toBe('&amp; &lt; &gt; &quot; &#39;');
  });

  it('neutralises a script-tag XSS payload', () => {
    expect(escapeHtml('<script>alert(1)</script>')).toBe(
      '&lt;script&gt;alert(1)&lt;/script&gt;'
    );
  });

  it('neutralises an img onerror XSS payload', () => {
    expect(escapeHtml('<img src=x onerror=alert(1)>')).toBe(
      '&lt;img src=x onerror=alert(1)&gt;'
    );
  });

  it('escapes ampersand first to avoid double-encoding', () => {
    expect(escapeHtml('Tom & Jerry <tag>')).toBe(
      'Tom &amp; Jerry &lt;tag&gt;'
    );
  });

  it('coerces null/undefined to an empty string', () => {
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });

  it('coerces numbers via String()', () => {
    expect(escapeHtml(42)).toBe('42');
  });
});
