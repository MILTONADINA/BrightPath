/**
 * INV-SEC-047: no portal service worker may cache an /api/ response.
 */
import { describe, it, expect, vi } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  LEGACY_SW_CACHE_NAMES,
  purgeLegacyServiceWorkerCaches,
} from '@/lib/legacy-sw-cache-purge';

const portalRoot = path.resolve(__dirname, '../../..');
const publicDir = path.join(portalRoot, 'public');
const mainSource = readFileSync(path.join(portalRoot, 'src/main.tsx'), 'utf8');

/**
 * Drop block and line comments (string-aware, so globs like '**\/*.js' survive)
 * so a commented-out entry cannot satisfy a check.
 */
function stripComments(src: string): string {
  let out = '';
  let quote = '';
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    const next = src[i + 1];
    if (quote) {
      out += c;
      if (c === '\\') out += src[++i] ?? '';
      else if (c === quote) quote = '';
    } else if (c === "'" || c === '"' || c === '`') {
      quote = c;
      out += c;
    } else if (c === '/' && next === '/') {
      while (i < src.length && src[i] !== '\n') i++;
      out += '\n';
    } else if (c === '/' && next === '*') {
      const end = src.indexOf('*/', i + 2);
      i = end === -1 ? src.length : end + 1;
    } else {
      out += c;
    }
  }
  return out;
}

const viteConfig = stripComments(
  readFileSync(path.join(portalRoot, 'vite.config.ts'), 'utf8'),
);

const BINARY_EXT = /\.(?:png|jpe?g|gif|webp|ico|woff2?|ttf|otf|eot|pdf|mp[34]|webm|zip|gz|wasm)$/i;
const CACHE_API = /\bcaches\s*\.\s*(?:open|match)\b|\bcache\s*\.\s*(?:put|add|addAll)\b/;

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}

describe('INV-SEC-047 portal service workers never cache /api/', () => {
  it('the legacy public/service-worker.js does not exist', () => {
    expect(existsSync(path.join(publicDir, 'service-worker.js'))).toBe(false);
  });

  const textFiles = listFiles(publicDir).filter((f) => !BINARY_EXT.test(f));

  it('scans at least one text file under public/', () => {
    expect(textFiles.length).toBeGreaterThan(0);
  });

  it('no text file under public/ references an /api/ path', () => {
    const offenders = textFiles
      .filter((f) => /\/api\b/.test(readFileSync(f, 'utf8')))
      .map((f) => path.relative(portalRoot, f));
    expect(offenders).toEqual([]);
  });

  it('no text file under public/ uses the Cache API', () => {
    // A worker doing cache.put(event.request, ...) caches /api/ without naming it.
    const offenders = textFiles
      .filter((f) => CACHE_API.test(stripComments(readFileSync(f, 'utf8'))))
      .map((f) => path.relative(portalRoot, f));
    expect(offenders).toEqual([]);
  });

  it('no runtimeCaching urlPattern in vite.config.ts matches an /api/ path', () => {
    const block = /runtimeCaching:\s*\[([\s\S]*?)\n\s*\],?/.exec(viteConfig);
    expect(block).not.toBeNull();
    const patterns = [...(block?.[1] ?? '').matchAll(/urlPattern:\s*\/((?:\\\/|[^/\n])+)\/([a-z]*)/g)];
    expect(patterns.length).toBeGreaterThan(0);
    for (const [, source, flags] of patterns) {
      const re = new RegExp(source, flags);
      for (const probe of ['/api/students', '/api/v1/files/signed?token=x', 'https://x.test/api/me', '/api/files/photo.png', '/api/reports/x.js']) {
        expect(re.test(probe), `${re} matches ${probe}`).toBe(false);
      }
    }
    // every urlPattern must be a regex literal we could evaluate above
    expect((block?.[1] ?? '').split('urlPattern:').length - 1).toBe(patterns.length);
  });

  it('navigateFallbackDenylist keeps /api, /rest and /functions', () => {
    const m = /navigateFallbackDenylist:\s*\[([^\]]*)\]/.exec(viteConfig);
    expect(m).not.toBeNull();
    expect(m?.[1]).toContain('/^\\/api/');
    expect(m?.[1]).toContain('/^\\/rest/');
    expect(m?.[1]).toContain('/^\\/functions/');
  });

  it('purges the legacy cache names', async () => {
    const del = vi.fn().mockResolvedValue(true);
    await purgeLegacyServiceWorkerCaches({ delete: del });
    expect(del.mock.calls.map((c) => c[0])).toEqual([...LEGACY_SW_CACHE_NAMES]);
  });

  it('main.tsx imports and calls the legacy cache purge at start-up', () => {
    const code = stripComments(mainSource);
    expect(code).toMatch(
      /import\s*\{[^}]*\bpurgeLegacyServiceWorkerCaches\b[^}]*\}\s*from\s*["']\.\/lib\/legacy-sw-cache-purge["']/,
    );
    expect(code).toMatch(/^\s*(?:void\s+)?purgeLegacyServiceWorkerCaches\(\)/m);
  });
});
