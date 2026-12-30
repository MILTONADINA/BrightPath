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

/**
 * Source text with comments removed. With `blankStrings`, string and template
 * literal bodies are blanked too, so a status number in a test label or a
 * comment never counts as a driven case.
 */
export function executableSource(source: string, blankStrings = false): string {
  let out = '';
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (ch === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
    } else if (ch === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      const stop = end === -1 ? source.length : end + 2;
      out += source.slice(i, stop).replace(/[^\n]/g, ' ');
      i = stop;
    } else if (ch === "'" || ch === '"' || ch === '`') {
      let j = i + 1;
      // A quote that never closes on its line (a regex literal such as /don't/) is not a string.
      while (j < source.length && source[j] !== ch && (ch === '`' || source[j] !== '\n')) j += source[j] === '\\' ? 2 : 1;
      if (source[j] !== ch) {
        out += ch;
        i += 1;
        continue;
      }
      const body = source.slice(i + 1, j);
      out += ch + (blankStrings ? body.replace(/[^\n]/g, ' ') : body) + ch;
      i = j + 1;
    } else {
      out += ch;
      i += 1;
    }
  }
  return out;
}

/** The top-level `const`/`function` name whose declaration holds `index`, if any. */
function enclosingHelper(code: string, index: number): string | null {
  const before = code.slice(0, index);
  const lines = before.split('\n');
  for (let k = lines.length - 1; k >= 0; k -= 1) {
    const line = lines[k];
    if (!line || /^\s/.test(line)) continue;
    const named = /^(?:export\s+)?(?:const|let|function)\s+([A-Za-z_$][\w$]*)/.exec(line);
    return named ? named[1] : null;
  }
  return null;
}

/**
 * True when some match of `pattern` in `code` is executed: inline in a test, or
 * in a helper that is used. With `mask` (the string-blanked text), a match must
 * start at a `start` hit in the mask, so a number inside a test label never
 * counts and never hides the real construction after it.
 */
function drives(code: string, pattern: RegExp, mask?: string, start?: RegExp): boolean {
  const starts = mask && start
    ? [...mask.matchAll(new RegExp(start.source, 'g'))].map((hit) => hit.index ?? 0)
    : [...code.matchAll(new RegExp(pattern.source, 'g'))].map((hit) => hit.index ?? 0);
  for (const at of starts) {
    if (mask && !new RegExp(pattern.source, 'y').test(code.slice(at))) continue;
    const helper = enclosingHelper(code, at);
    if (!helper) return true;
    const uses = code.match(new RegExp(`(?<![\\w$.])${helper.replace(/\$/g, '\\$')}\\b`, 'g'))?.length ?? 0;
    if (uses > 1) return true;
  }
  return false;
}

const FIVE_XX = /\b50[0-4]\b/;
const TIMEOUT_408 = /\b408\b/;
const LOST_ANSWER =
  /new Error\(\s*['"]Network Error['"]|message\s*:\s*['"]Network Error['"]|code\s*:\s*['"](?:ERR_NETWORK|ECONNABORTED)['"]|\b(?:lostResponse|networkError|networkDrop|noResponse)\s*\(/;
const STATUS_4XX = /\b4(?!08)\d\d\b/;
const CODED_4XX = /4\d\d\b[^;\n]{0,160}?(?:\bcode\s*:\s*['"`][A-Za-z]|['"`][A-Za-z][\w]*[._][\w.]+['"`])/;

/**
 * The cases INV-VERIFY-191 needs a receipt suite to drive, read from executable
 * code only (comments removed; status numbers outside string literals): a 5xx,
 * a 408, no answer, and a coded 4xx refusal. A case named only in a comment, a
 * test label, or an unused helper does not count.
 */
export function receiptSuiteGaps(source: string): string[] {
  const gaps: string[] = [];
  const code = executableSource(source);
  const numbers = executableSource(source, true);
  if (!/G5\.2|INV-VERIFY-191/.test(source)) gaps.push('names no G5.2 / INV-VERIFY-191 contract');
  if (!drives(numbers, FIVE_XX)) gaps.push('drives no 5xx answer');
  if (!drives(numbers, TIMEOUT_408)) gaps.push('drives no 408 answer');
  if (!drives(code, LOST_ANSWER)) gaps.push('drives no lost answer');
  if (!drives(code, CODED_4XX, numbers, STATUS_4XX)) gaps.push('drives no coded 4xx refusal');
  return gaps;
}

const MUTATING_CALL =
  /\.(?:post|put|patch|delete)\s*(?:<[^>()]*>)?\s*\(|method\s*:\s*['"](?:POST|PUT|PATCH|DELETE)['"]/;

/**
 * True when this source sends a mutating HTTP call but is not an effectful
 * save unit: it mints no intent of its own (its caller may, or nothing does).
 * INV-VERIFY-217 does not census these; they are named debt, not verified.
 */
export function isIntentlessWriterSource(source: string): boolean {
  return MUTATING_CALL.test(executableSource(source)) && !isSaveUnitSource(source);
}

/** Every intent-less writer, as a path relative to apps/portal/src. */
export function scanIntentlessWriters(root = PORTAL_SRC): string[] {
  return walk(root, [])
    .map((path) => relative(root, path).split('\\').join('/'))
    .filter((rel) => !NOT_PRODUCT.test(rel))
    .filter((rel) => isIntentlessWriterSource(readFileSync(join(root, rel), 'utf8')))
    .sort();
}
