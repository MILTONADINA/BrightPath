/**
 * INV-VERIFY-217 census scanner. An "effectful save unit" is a portal source
 * file that mints a client intent id (`newIntentId(`, `intentFor(` or
 * `randomUUID(`) and names the intent or `Idempotency-Key` it sends: the
 * place where a screen decides whether a failed save keeps or replaces its
 * intent. The import graph lets the census prove that a suite it names can
 * reach the unit it claims to cover.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

export const PORTAL_SRC = resolve(__dirname, '..', '..');

const MINT = /\b(?:newIntentId|intentFor)\s*\(|\brandomUUID\s*\(/;
const INTENT = /Idempotency-Key|intent_id|intentId|idempotencyKey|idempotency_key/;
const NOT_PRODUCT =
  /(^|\/)(tests|__tests__)\/|\.(test|spec)\.tsx?$|\.fixture\.tsx?$|test-?kit|test-?utils|test-?helpers|fixtures?\.tsx?$|^integrations\/supabase\//i;

function walk(dir: string, out: string[]): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.tsx?$/.test(name)) out.push(path);
  }
  return out;
}

/** True when this source text is an effectful save unit. */
export function isSaveUnitSource(source: string): boolean {
  return MINT.test(source) && INTENT.test(source);
}

/** Every effectful save unit, as a path relative to apps/portal/src. */
export function scanSaveUnits(root = PORTAL_SRC): string[] {
  return walk(root, [])
    .map((path) => relative(root, path).split('\\').join('/'))
    .filter((rel) => !NOT_PRODUCT.test(rel))
    .filter((rel) => isSaveUnitSource(readFileSync(join(root, rel), 'utf8')))
    .sort();
}

const SPECIFIER =
  /(?:\bimport|\bexport)\s[^'"]*?\bfrom\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)|\bimport\s+['"]([^'"]+)['"]/g;
const EXTENSIONS = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'];

function resolveSpecifier(from: string, spec: string, root: string): string | null {
  let base: string;
  if (spec.startsWith('@/')) base = join(root, spec.slice(2));
  else if (spec.startsWith('.')) base = resolve(dirname(from), spec);
  else return null;
  for (const ext of EXTENSIONS) {
    const candidate = base + ext;
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

/** Every portal source file a suite statically reaches, relative to apps/portal/src. */
export function reachableFrom(suite: string, root = PORTAL_SRC): Set<string> {
  const seen = new Set<string>();
  const stack = [join(root, suite)];
  while (stack.length) {
    const file = stack.pop() as string;
    if (seen.has(file)) continue;
    seen.add(file);
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(SPECIFIER)) {
      const target = resolveSpecifier(file, match[1] ?? match[2] ?? match[3], root);
      if (target && !seen.has(target)) stack.push(target);
    }
  }
  return new Set([...seen].map((path) => relative(root, path).split('\\').join('/')));
}

/** The cases INV-VERIFY-191 needs a receipt suite to drive: a 5xx and no answer. */
export function receiptSuiteGaps(source: string): string[] {
  const gaps: string[] = [];
  if (!/G5\.2|INV-VERIFY-191/.test(source)) gaps.push('names no G5.2 / INV-VERIFY-191 contract');
  if (!/\b50[0-4]\b/.test(source)) gaps.push('drives no 5xx answer');
  if (!/ERR_NETWORK|Network Error|no response|lost ?response|lostResponse|dropped|networkError/i.test(source)) {
    gaps.push('drives no lost answer');
  }
  return gaps;
}
