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
const viteConfig = readFileSync(path.join(portalRoot, 'vite.config.ts'), 'utf8');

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

  it('no script under public/ references an /api/ path', () => {
    const offenders = listFiles(publicDir)
      .filter((f) => /\.(?:js|mjs|cjs)$/.test(f))
      .filter((f) => /\/api\b/.test(readFileSync(f, 'utf8')))
      .map((f) => path.relative(portalRoot, f));
    expect(offenders).toEqual([]);
  });

  it('no runtimeCaching urlPattern in vite.config.ts matches an /api/ path', () => {
    const block = /runtimeCaching:\s*\[([\s\S]*?)\n\s{8}\],/.exec(viteConfig);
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
    expect(m?.[1]).toContain('/^\\/api/');
    expect(m?.[1]).toContain('/^\\/rest/');
    expect(m?.[1]).toContain('/^\\/functions/');
  });

  it('purges the legacy cache names', async () => {
    const del = vi.fn().mockResolvedValue(true);
    await purgeLegacyServiceWorkerCaches({ delete: del });
    expect(del.mock.calls.map((c) => c[0])).toEqual([...LEGACY_SW_CACHE_NAMES]);
  });
});
