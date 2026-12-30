// INV-VERIFY-024-CLASS: Walks every portal production source and asserts each blank-target link or window.open carries noopener.
/**
 * US-79.2 (BP-BLUEPRINT-0423-AC-001) - portal output contexts.
 *
 * URL context: only http(s), mailto and same-origin rooted paths are admitted;
 * javascript:, data:, unknown schemes and control characters fail safely.
 * Plain-text context: no lossy regex stripping; control characters removed and
 * trimmed, markup kept as text for React to encode.
 * Link context: a new tab always carries rel="noopener noreferrer", and no
 * non-test target="_blank" in the portal source lacks it.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkSafeUrl, isSafeUrl, openSafeUrl, relFor, safeUrl } from '@/lib/safe-url';
import { normalizePlainText, stripControlCharacters } from '@/lib/plain-text';
import { sanitizeHtml } from '@/lib/input-validation';
import { sanitizeString } from '@/lib/security';

const ORIGIN = 'https://portal.example.org';

describe('US-79.2 safe URL context', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['https://example.org/docs?q=1#a', 'https://example.org/docs?q=1#a'],
    ['http://example.org/', 'http://example.org/'],
    ['mailto:registrar@example.org', 'mailto:registrar@example.org'],
    ['/portal/reports?term=2', '/portal/reports?term=2'],
    ['  https://example.org/x  ', 'https://example.org/x'],
  ])('admits %s', (raw, href) => {
    expect(safeUrl(raw, ORIGIN)).toBe(href);
  });

  it.each([
    ['javascript:alert(1)', 'disallowed_scheme'],
    ['JaVaScRiPt:alert(1)', 'disallowed_scheme'],
    ['data:text/html,<script>alert(1)</script>', 'disallowed_scheme'],
    ['vbscript:msgbox(1)', 'disallowed_scheme'],
    ['blob:https://portal.example.org/uuid', 'disallowed_scheme'],
    ['file:///etc/passwd', 'disallowed_scheme'],
    ['foo:bar', 'disallowed_scheme'],
    ['java\tscript:alert(1)', 'control_character'],
    ['https://example.org/\nSet-Cookie', 'control_character'],
    ['https://exa\u202emple.org', 'control_character'],
    ['//evil.example/', 'protocol_relative'],
    ['/\\evil.example', 'backslash'],
    ['https://portal.example.org@evil.example/', 'userinfo'],
    ['reports/today', 'relative_not_rooted'],
    ['', 'empty'],
  ])('refuses %s (%s)', (raw, reason) => {
    expect(checkSafeUrl(raw, ORIGIN)).toEqual({ ok: false, reason });
    expect(isSafeUrl(raw, ORIGIN)).toBe(false);
  });

  it('refuses non-string input without throwing', () => {
    expect(safeUrl(undefined, ORIGIN)).toBeNull();
    expect(safeUrl(42 as unknown as string, ORIGIN)).toBeNull();
  });

  it('marks cross-origin and mailto URLs as external, rooted paths as internal', () => {
    expect(checkSafeUrl('https://example.org/', ORIGIN)).toMatchObject({ ok: true, external: true });
    expect(checkSafeUrl('mailto:a@example.org', ORIGIN)).toMatchObject({ ok: true, external: true });
    expect(checkSafeUrl('/x', ORIGIN)).toMatchObject({ ok: true, external: false });
  });

  it('openSafeUrl opens only admitted URLs, always without an opener', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    expect(openSafeUrl('javascript:alert(1)')).toBe(false);
    expect(openSafeUrl('')).toBe(false);
    expect(open).not.toHaveBeenCalled();
    expect(openSafeUrl('https://example.org/file.pdf')).toBe(true);
    expect(open).toHaveBeenCalledWith('https://example.org/file.pdf', '_blank', 'noopener,noreferrer');
  });

  it('relFor always adds noopener noreferrer to a new tab', () => {
    expect(relFor('_blank')).toBe('noopener noreferrer');
    expect(relFor('_blank', 'external')).toBe('external noopener noreferrer');
    expect(relFor('_blank', 'noopener')).toBe('noopener noreferrer');
    expect(relFor(undefined, 'nofollow')).toBe('nofollow');
  });
});

describe('US-79.2 plain-text context is not a lossy regex strip', () => {
  it('keeps markup-looking prose as text for React to encode', () => {
    for (const fn of [sanitizeHtml, sanitizeString, normalizePlainText]) {
      expect(fn('<img src=x onerror=alert(1)>')).toBe('<img src=x onerror=alert(1)>');
      expect(fn('Form 4 < Form 5; x=1, onboarding=done')).toBe('Form 4 < Form 5; x=1, onboarding=done');
      expect(fn('  Kwame Nkrumah Secondary - Form 4B  ')).toBe('Kwame Nkrumah Secondary - Form 4B');
    }
  });

  it('removes control and bidi override characters but keeps line breaks and tabs', () => {
    expect(normalizePlainText('a\u0000b\u0007c\u202ed\u2066e')).toBe('abcde');
    expect(normalizePlainText('line 1\nline 2\tend')).toBe('line 1\nline 2\tend');
    expect(stripControlCharacters('John ')).toBe('John ');
  });
});

describe('US-79.2 portal links', () => {
  const SRC = join(__dirname, '..', '..');
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === 'tests' ? [] : walk(full);
      return /\.(tsx?|jsx?)$/.test(entry.name) && !/\.test\./.test(entry.name) ? [full] : [];
    });

  it('every target="_blank" in portal source carries noopener', () => {
    const offenders: string[] = [];
    for (const file of walk(SRC)) {
      const lines = readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, index) => {
        if (!line.includes('target="_blank"')) return;
        const context = lines.slice(Math.max(0, index - 4), index + 5).join('\n');
        if (!/noopener/.test(context) && !/SafeExternalLink/.test(context)) {
          offenders.push(`${file}:${index + 1}`);
        }
      });
    }
    expect(offenders).toEqual([]);
  });

  it('no window.open(url, "_blank") without noopener outside print helpers', () => {
    const offenders: string[] = [];
    for (const file of walk(SRC)) {
      const source = readFileSync(file, 'utf8');
      const calls = source.match(/window\.open\([^;]*?["']_blank["'][^;]*?\)/g) ?? [];
      for (const call of calls) {
        if (/noopener/.test(call)) continue;
        // Print previews need the window handle to call print(); they open a
        // same-origin blob/about:blank document they write themselves.
        if (/printWindow/.test(source) && /const printWindow = window\.open/.test(source)) continue;
        offenders.push(`${file}: ${call}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
