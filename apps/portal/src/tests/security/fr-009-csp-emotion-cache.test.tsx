// Feature 79 FR-009 (BP-BLUEPRINT-0424-001), INV-SEC-002: the portal CSP target
// uses hashes, not style-src 'unsafe-inline'. Emotion styles must therefore be
// inserted through CSSOM into EMPTY <style> containers, which the empty-string
// SHA-256 admits.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { CacheProvider, Global } from '@emotion/react';
import Box from '@mui/material/Box';
import { prefixer } from 'stylis';
import {
  EMPTY_STYLE_ELEMENT_HASH_SOURCE,
  createCspEmotionCache,
  cspEmotionCache,
} from '@/lib/csp-emotion-cache';

const REPO_ROOT = path.resolve(__dirname, '../../../../..');

function rootVercelHeader(key: string): string | undefined {
  const config = JSON.parse(readFileSync(path.join(REPO_ROOT, 'vercel.json'), 'utf8')) as {
    headers: { source: string; headers: { key: string; value: string }[] }[];
  };
  return config.headers
    .find((route) => route.source === '/(.*)')
    ?.headers.find((h) => h.key === key)?.value;
}

describe('FR-009 CSP-compatible Emotion cache', () => {
  it('the hash source is the SHA-256 of the empty string', () => {
    const digest = createHash('sha256').update('').digest('base64');
    expect(EMPTY_STYLE_ELEMENT_HASH_SOURCE).toBe(`'sha256-${digest}'`);
  });

  it('every cache is speedy, so rules go through CSSOM and never become text nodes', () => {
    expect(cspEmotionCache.sheet.isSpeedy).toBe(true);
    const rtl = createCspEmotionCache({ key: 'csp-test-rtl', stylisPlugins: [prefixer] });
    expect(rtl.sheet.isSpeedy).toBe(true);
    expect(rtl.key).toBe('csp-test-rtl');
  });

  it('rendering MUI through the cache leaves every emotion <style> container empty', () => {
    const cache = createCspEmotionCache({ key: 'csp-test' });
    render(
      <CacheProvider value={cache}>
        <Global styles={{ body: { margin: 0 } }} />
        <Box sx={{ color: 'red', p: 2 }}>styled</Box>
      </CacheProvider>,
    );
    const containers = Array.from(document.querySelectorAll('style[data-emotion^="csp-test"]'));
    expect(containers.length).toBeGreaterThan(0);
    for (const element of containers) {
      // An empty text node hashes to the admitted empty-string SHA-256.
      expect(element.textContent).toBe('');
      const digest = createHash('sha256').update(element.textContent ?? '').digest('base64');
      expect(`'sha256-${digest}'`).toBe(EMPTY_STYLE_ELEMENT_HASH_SOURCE);
    }
  });

  it('refuses a build-time empty nonce and an invalid key (no fake nonce)', () => {
    expect(() => createCspEmotionCache({ key: 'ok', nonce: '  ' })).toThrow(/empty nonce/);
    expect(() => createCspEmotionCache({ key: 'Bad_Key' })).toThrow(/invalid cache key/);
    const nonced = createCspEmotionCache({ key: 'nonced', nonce: 'per-request-value' });
    expect(nonced.sheet.nonce).toBe('per-request-value');
  });

  it('the narrowed report-only policy admits the empty-sheet hash and no unsafe-inline style', () => {
    const target = rootVercelHeader('Content-Security-Policy-Report-Only');
    expect(target).toBeDefined();
    const styleSrc = (target ?? '')
      .split(';')
      .map((d) => d.trim())
      .find((d) => d.startsWith('style-src '));
    expect(styleSrc).toBe(`style-src 'self' ${EMPTY_STYLE_ELEMENT_HASH_SOURCE}`);
    expect(target).not.toContain("'unsafe-inline'");
    expect(target).not.toContain("'unsafe-eval'");
  });
});
