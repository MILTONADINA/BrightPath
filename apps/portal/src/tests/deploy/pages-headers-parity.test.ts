// INV-SEC-048 — the Cloudflare Pages _headers must carry exactly the headers and
// CSP directives declared in the repository-root
// vercel.json, the config production serves (scripts/check-portal-csp.mjs), so
// the two hosts cannot drift apart silently.
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

const portalRoot = path.resolve(__dirname, '../../..');
const productionVercel = path.resolve(portalRoot, '../..', 'vercel.json');
const vercel = JSON.parse(readFileSync(productionVercel, 'utf8')) as {
  headers: { source: string; headers: { key: string; value: string }[] }[];
  rewrites: { source: string; destination: string }[];
};
const headersFile = readFileSync(path.join(portalRoot, 'cloudflare/_headers'), 'utf8');

// Vercel route source -> Pages path pattern. Only catch-all and prefix wildcards occur here.
function toPagesPath(source: string): string {
  if (source === '/(.*)') return '/*';
  if (source.endsWith('/(.*)')) return `${source.slice(0, -'(.*)'.length)}*`;
  return source;
}

function parseHeadersFile(text: string): Map<string, Map<string, string>> {
  const rules = new Map<string, Map<string, string>>();
  let current: Map<string, string> | undefined;
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue;
    if (!line.startsWith(' ')) {
      current = new Map();
      rules.set(line.trim(), current);
      continue;
    }
    const idx = line.indexOf(':');
    current?.set(line.slice(0, idx).trim(), line.slice(idx + 1).trim());
  }
  return rules;
}

function parseCsp(value: string): Map<string, string> {
  const directives = new Map<string, string>();
  for (const raw of value.split(';')) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const [name, ...sources] = trimmed.split(/\s+/);
    directives.set(name, sources.join(' '));
  }
  return directives;
}

const expected = new Map<string, Map<string, string>>();
for (const route of vercel.headers) {
  const path = toPagesPath(route.source);
  const entries = expected.get(path) ?? new Map<string, string>();
  for (const h of route.headers) {
    // Vercel's empty value removes an upstream header. Pages adds no such header,
    // so the empty entry is omitted here and the no-extra-header check still applies.
    if (h.value === '') continue;
    entries.set(h.key, h.value);
  }
  expected.set(path, entries);
}
const actual = parseHeadersFile(headersFile);

describe('INV-SEC-048 Pages _headers parity with the production vercel.json', () => {
  it('declares the same path rules as vercel.json, and no others', () => {
    expect([...actual.keys()].sort()).toEqual([...expected.keys()].sort());
  });

  it('declares every vercel.json header with the same value, and no extra header', () => {
    // The loop below proves nothing if vercel.json yields no rules.
    expect(expected.size).toBeGreaterThan(0);
    for (const [path, entries] of expected) {
      const got = actual.get(path);
      expect(got, `missing rule ${path}`).toBeDefined();
      expect([...(got ?? new Map()).entries()].sort(), `rule ${path}`).toEqual(
        [...entries.entries()].sort()
      );
    }
  });

  it('matches every Content-Security-Policy directive exactly', () => {
    const vercelCsp = expected.get('/*')?.get('Content-Security-Policy');
    const pagesCsp = actual.get('/*')?.get('Content-Security-Policy');
    expect(vercelCsp).toBeDefined();
    expect(pagesCsp).toBeDefined();
    const want = parseCsp(vercelCsp ?? '');
    const got = parseCsp(pagesCsp ?? '');
    expect([...got.keys()].sort()).toEqual([...want.keys()].sort());
    for (const [name, sources] of want) expect(got.get(name), `directive ${name}`).toBe(sources);
  });

  it('stays inside Cloudflare Pages _headers limits (100 rules, 2000 characters per line)', () => {
    expect(actual.size).toBeLessThanOrEqual(100);
    for (const line of headersFile.split('\n')) expect(line.length).toBeLessThanOrEqual(2000);
  });

  // Vercel applies its rewrite only after the filesystem, so assets are served as
  // themselves. Pages applies _redirects "regardless of whether or not an asset
  // matches", so a `/* /index.html 200` rule would serve index.html for /assets/*.
  // The equivalent on Pages is its built-in SPA fallback (no top-level 404.html).
  it('keeps the SPA fallback equivalent to the vercel.json rewrite without a catch-all _redirects rule', () => {
    expect(vercel.rewrites).toEqual([
      { source: '/api/(.*)', destination: '${BACKEND_ORIGIN}/api/$1' },
      { source: '/(.*)', destination: '/index.html' },
    ]);
    expect(readdirSync(path.join(portalRoot, 'cloudflare'))).not.toContain('_redirects');
    expect(readdirSync(path.join(portalRoot, 'public'))).not.toContain('404.html');
  });

  it('copies exactly the routing files in cloudflare/ into dist', () => {
    const script = readFileSync(
      path.resolve(portalRoot, '../../scripts/cloudflare-pages-assets.mjs'),
      'utf8'
    );
    expect(readdirSync(path.join(portalRoot, 'cloudflare')).sort()).toEqual(['_headers']);
    expect(script).toContain("const FILES = ['_headers'];");
  });
});
