/**
 * Locale catalog parity — measured against the real JSON on disk.
 *
 * WHAT THIS REPLACES. `src/tests/i18n/pages-namespace.test.ts` was 191 lines
 * whose only import was vitest. It declared `const enTranslations = { profile:
 * { title: 'My Profile', ... } }` inside the file and then asserted that that
 * object had the keys it had just been given. Subject and expectation were the
 * same literal, so deleting every real locale file, renaming a namespace, or
 * shipping a French catalog with an English-only key would all have left it
 * green. BrightPath ships in 7 languages across 54 countries (CLAUDE.md §7);
 * that is precisely the coverage nobody could see.
 *
 * WHAT IT DOES NOW. It reads `src/i18n/languages/<lng>/<ns>.json` off disk,
 * takes the language list from `src/i18n/config.ts` (so a language added to
 * i18next but not to disk fails here), and holds the catalogs to the contract
 * i18next actually depends on:
 *
 *   1. Every supported language has every namespace file, and each parses.
 *   2. No translation carries a key English does not have — an extra key is a
 *      typo or a rename that never propagated, and it can never be rendered.
 *   3. No empty or whitespace-only value: i18next renders "" as a real
 *      translation, so a blank label silently erases UI text rather than
 *      falling back to English.
 *   4. Interpolation parity: `{{count}}`-style tokens must match English
 *      exactly, or the rendered string leaks a raw placeholder or drops a
 *      value.
 *   5. Missing-key counts may not exceed `locale-coverage-baseline.json`, and
 *      a count that has IMPROVED fails too, demanding the baseline be
 *      tightened — the same ratchet discipline as the semgrep and vacuous-test
 *      gates, so translation coverage can only move one way.
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const LANG_DIR = path.resolve(__dirname, '../../i18n/languages');
const CONFIG = path.resolve(__dirname, '../../i18n/config.ts');
const BASELINE = path.resolve(__dirname, './locale-coverage-baseline.json');

const NAMESPACES = ['common', 'onboarding', 'payments', 'errors', 'pages'] as const;
type Namespace = (typeof NAMESPACES)[number];

/** Bundled catalogs remain checked even when the release gate denies activation. */
function supportedLanguages(): string[] {
  const src = readFileSync(CONFIG, 'utf8');
  const m = src.match(/export const BUNDLED_LANGUAGES\s*=\s*\[([^\]]+)\]/);
  if (!m) throw new Error('could not read BUNDLED_LANGUAGES from i18n/config.ts');
  return m[1]
    .split(',')
    .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
    .filter(Boolean);
}

type Flat = Record<string, string>;

function flatten(node: unknown, prefix = '', out: Flat = {}): Flat {
  if (node === null || typeof node !== 'object' || Array.isArray(node)) {
    out[prefix] = String(node);
    return out;
  }
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out);
    else out[key] = v as string;
  }
  return out;
}

function catalogPath(lng: string, ns: Namespace): string {
  return path.join(LANG_DIR, lng, `${ns}.json`);
}

function loadCatalog(lng: string, ns: Namespace): Flat {
  return flatten(JSON.parse(readFileSync(catalogPath(lng, ns), 'utf8')));
}

const TOKEN = /\{\{\s*([\w.]+)\s*\}\}/g;
const tokensIn = (s: string): string[] =>
  [...s.matchAll(TOKEN)].map((m) => m[1]).sort();

const LANGUAGES = supportedLanguages();
const OTHERS = LANGUAGES.filter((l) => l !== 'en');
const english: Record<Namespace, Flat> = Object.fromEntries(
  NAMESPACES.map((ns) => [ns, loadCatalog('en', ns)]),
) as Record<Namespace, Flat>;

const baseline = JSON.parse(readFileSync(BASELINE, 'utf8')) as {
  missingKeys: Record<string, Record<string, number>>;
};

describe('locale catalogs', () => {
  it('reads the language list from the app config rather than restating it', () => {
    // A floor, for the same reason require_files exists in the gate script: a
    // regex that stopped matching would silently reduce this whole suite to
    // "nothing to check".
    expect(LANGUAGES).toContain('en');
    expect(LANGUAGES.length).toBeGreaterThanOrEqual(7);
  });

  it.each(LANGUAGES)('%s has every namespace file on disk', (lng) => {
    const missing = NAMESPACES.filter((ns) => !existsSync(catalogPath(lng, ns)));
    expect(missing).toEqual([]);
  });

  it.each(LANGUAGES)('%s catalogs parse and contain only string leaves', (lng) => {
    const offenders: string[] = [];
    for (const ns of NAMESPACES) {
      const raw = JSON.parse(readFileSync(catalogPath(lng, ns), 'utf8')) as unknown;
      const walk = (node: unknown, keyPath: string) => {
        if (node !== null && typeof node === 'object' && !Array.isArray(node)) {
          for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
            walk(v, keyPath ? `${keyPath}.${k}` : k);
          }
          return;
        }
        if (typeof node !== 'string') offenders.push(`${ns}:${keyPath} (${typeof node})`);
      };
      walk(raw, '');
    }
    expect(offenders).toEqual([]);
  });

  it.each(OTHERS)('%s has no key English does not have', (lng) => {
    const extras: string[] = [];
    for (const ns of NAMESPACES) {
      const cat = loadCatalog(lng, ns);
      for (const key of Object.keys(cat)) {
        if (!(key in english[ns])) extras.push(`${ns}:${key}`);
      }
    }
    // An extra key is unreachable — nothing in the app asks for it — and it is
    // almost always a rename that never propagated back to English.
    expect(extras).toEqual([]);
  });

  it.each(LANGUAGES)('%s has no empty or whitespace-only translation', (lng) => {
    const blanks: string[] = [];
    for (const ns of NAMESPACES) {
      for (const [key, value] of Object.entries(loadCatalog(lng, ns))) {
        if (value.trim() === '') blanks.push(`${ns}:${key}`);
      }
    }
    // i18next treats "" as a present translation, so a blank does NOT fall back
    // to English — it erases the label.
    expect(blanks).toEqual([]);
  });

  it.each(OTHERS)('%s keeps English interpolation tokens intact', (lng) => {
    const broken: string[] = [];
    for (const ns of NAMESPACES) {
      const cat = loadCatalog(lng, ns);
      for (const [key, value] of Object.entries(cat)) {
        const en = english[ns][key];
        if (en === undefined) continue;
        const want = tokensIn(en);
        const got = tokensIn(value);
        if (want.join('|') !== got.join('|')) {
          broken.push(`${ns}:${key} expected {{${want.join(',')}}} got {{${got.join(',')}}}`);
        }
      }
    }
    expect(broken).toEqual([]);
  });

  it.each(OTHERS)('%s translation coverage matches its baseline exactly', (lng) => {
    const actual: Record<string, number> = {};
    for (const ns of NAMESPACES) {
      const cat = loadCatalog(lng, ns);
      const missing = Object.keys(english[ns]).filter((k) => !(k in cat));
      if (missing.length > 0) actual[ns] = missing.length;
    }
    const expected = baseline.missingKeys[lng] ?? {};
    // Equality, not `<=`: a regression fails, and so does an improvement that
    // was not written back — otherwise the ratchet quietly stops ratcheting.
    expect(actual).toEqual(expected);
  });

  it('the baseline names only supported languages and real namespaces', () => {
    for (const [lng, byNs] of Object.entries(baseline.missingKeys)) {
      expect(LANGUAGES).toContain(lng);
      for (const ns of Object.keys(byNs)) {
        expect(NAMESPACES as readonly string[]).toContain(ns);
      }
    }
  });
});
