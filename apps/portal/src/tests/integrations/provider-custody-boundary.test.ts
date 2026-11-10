import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Feature 73 US-73.2 / FR-005 (BP-BLUEPRINT-0445-AC-001), INV-SEC-023.
 *
 * Repository search gate over portal source: no browser-built provider
 * authorization URL, no `Authorization: Bearer` call to a provider business
 * API, no read of a delegated `access_token`, and the Classroom sync sends
 * no browser-fetched provider payload.
 */
// This file lives at src/tests/integrations/.
const SRC = join(__dirname, '..', '..');

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== 'tests' && name !== 'node_modules') walk(p, out);
    }
    else if (/\.(ts|tsx)$/.test(p) && !/\.test\.(ts|tsx)$/.test(p)) out.push(p);
  }
  return out;
}

const FILES = walk(SRC).map((p) => ({ rel: relative(SRC, p), text: readFileSync(p, 'utf8') }));

const AUTHORIZE_URL =
  /(accounts\.google\.com\/o\/oauth2|login\.microsoftonline\.com\/[^'"`]*\/oauth2|zoom\.us\/oauth\/authorize)/;
const PROVIDER_API =
  /(classroom\.googleapis\.com|graph\.microsoft\.com|api\.zoom\.us)/;

describe('US-73.2 browser OAuth and Bearer provider branches are removed', () => {
  it('scans a non-empty portal source tree', () => {
    expect(FILES.length).toBeGreaterThan(100);
  });

  it('FR-005 no portal file builds a provider authorization URL', () => {
    expect(FILES.filter((f) => AUTHORIZE_URL.test(f.text)).map((f) => f.rel)).toEqual([]);
  });

  it('FR-005 no portal file calls a provider business API', () => {
    expect(FILES.filter((f) => PROVIDER_API.test(f.text)).map((f) => f.rel)).toEqual([]);
  });

  it('FR-003 no portal integration reads a delegated access or refresh token', () => {
    const offenders = FILES.filter(
      (f) => f.rel.startsWith('integrations') || f.rel.endsWith('lib/api/integrations.ts'),
    ).filter((f) => /\b(access_token|refresh_token)\b/.test(f.text));
    expect(offenders.map((f) => f.rel)).toEqual([]);
  });

  it('the Classroom sync sends no browser-fetched course payload', () => {
    const api = FILES.find((f) => f.rel.endsWith('lib/api/integrations.ts'));
    expect(api).toBeDefined();
    expect(api!.text).not.toMatch(/google-classroom\/sync['"`],\s*\{\s*courses/);
    expect(api!.text).not.toMatch(/fetchGoogle(Courses|Grades)/);
  });
});
