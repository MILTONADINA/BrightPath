// INV-VERIFY-024-TOPOLOGY: Verifies the self-host Caddy route configuration forwards api requests before the portal SPA fallback.
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { describe, expect, it } from 'vitest';
const src = resolve(import.meta.dirname, '../..');
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'tests' ? [] : sources(path);
    return /\.tsx?$/.test(entry.name) && !entry.name.includes('.test.') ? [path] : [];
  });
}
describe('ADR-005 same-origin routing and generated SDK isolation', () => {
  it('self-host Caddy forwards API requests before the portal SPA fallback', () => {
    const caddy = readFileSync(resolve(src, '../../../deploy/selfhost/Caddyfile'), 'utf8');
    expect(caddy).toMatch(/@api path \/api \/api\/\*/);
    const api = caddy.indexOf('handle @api');
    const spa = caddy.indexOf('@hashed path /assets/*');
    expect(api).toBeGreaterThan(-1);
    expect(spa).toBeGreaterThan(api);
    expect(caddy.slice(api, spa)).toContain('reverse_proxy backend:3000');
    expect(caddy.slice(api, spa)).not.toMatch(/uri\s+(?:strip_prefix|replace)|rewrite/);
  });
  it('has no production import of the generated persisting browser client', () => {
    const scanned = sources(src);
    // The scan must actually reach the portal's production sources (and the generated client itself).
    expect(scanned.length).toBeGreaterThan(100);
    expect(scanned.some((path) => path.endsWith('/integrations/supabase/client.ts'))).toBe(true);
    for (const path of scanned) {
      if (path.endsWith('/integrations/supabase/client.ts')) continue;
      const source = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
      expect(source, path).not.toMatch(/(?:from\s*|import\s*\()\s*['"][^'"]*integrations\/supabase\/client['"]/);
    }
  });
});
