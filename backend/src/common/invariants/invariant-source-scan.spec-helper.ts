import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative, resolve } from 'path';

/**
 * Shared primitives for the repository-wide invariant scanners in this folder.
 *
 * These scanners are deliberately source-level: each invariant is a property of
 * EVERY module on a surface, so a per-site unit test can only sample it
 * (INV-VERIFY-002 — a walk that covers nothing reports compliance). Each
 * scanner is proven able to fail by feeding it a violating fixture before it
 * reads the real tree.
 */

/** Repository root, from backend/src/common/invariants. */
export const REPO_ROOT = resolve(__dirname, '..', '..', '..', '..');

const SKIPPED_DIRECTORIES = new Set([
  'node_modules',
  'dist',
  'build',
  'coverage',
]);

/** A source file the scanners may read: not a test, not generated build output. */
export function isScannedSource(
  name: string,
  extensions: readonly string[] = ['.ts', '.tsx'],
): boolean {
  if (name.endsWith('.d.ts')) return false;
  if (name.includes('.spec.')) return false;
  if (name.includes('.test.')) return false;
  if (name.endsWith('_test.ts') || name.endsWith('_test.dart')) return false;
  return extensions.some((extension) => name.endsWith(extension));
}

/** Every scannable file under one repo-relative root, sorted for stable output. */
export function walkSourceFiles(
  root: string,
  extensions: readonly string[] = ['.ts', '.tsx'],
): string[] {
  const found: string[] = [];
  const pending = [resolve(REPO_ROOT, root)];
  while (pending.length > 0) {
    const directory = pending.pop()!;
    // A root that cannot be read is an error, never an empty scan: inside a mount
    // that lacks the tree, a swallowed read made every invariant pass on zero files
    // (INV-VERIFY-010, INV-VERIFY-097).
    const entries = readdirSync(directory);
    for (const entry of entries) {
      const path = join(directory, entry);
      const stats = statSync(path);
      if (stats.isDirectory()) {
        if (SKIPPED_DIRECTORIES.has(entry)) continue;
        pending.push(path);
        continue;
      }
      if (isScannedSource(entry, extensions)) found.push(path);
    }
  }
  return found.sort();
}

/** Repo-relative POSIX path for a scanner finding. */
export function repoRelative(path: string): string {
  return relative(REPO_ROOT, path).split('\\').join('/');
}

/** 1-based line number of an offset in `text`. */
export function lineAt(text: string, offset: number): number {
  return text.slice(0, offset).split('\n').length;
}

/** Removes `/* … *\/` and `// …` comments, leaving newlines in place. */
export function stripComments(text: string): string {
  const withoutBlocks = text.replace(/\/\*[\s\S]*?\*\//g, (block) =>
    block.replace(/[^\n]/g, ' '),
  );
  return withoutBlocks.replace(/\/\/[^\n]*/g, (line) =>
    line.replace(/[^\n]/g, ' '),
  );
}

/**
 * Blanks string literal CONTENT while keeping `${…}` expressions, so an
 * identifier search never matches user-facing prose and still sees
 * `` `${phone}` ``. Quotes and braces are preserved to keep offsets stable.
 */
export function stripLiteralText(text: string): string {
  let out = '';
  let index = 0;
  while (index < text.length) {
    const char = text[index];
    if (char === "'" || char === '"') {
      out += char;
      index += 1;
      while (index < text.length && text[index] !== char) {
        if (text[index] === '\\') {
          out += '  ';
          index += 2;
          continue;
        }
        out += ' ';
        index += 1;
      }
      if (index < text.length) {
        out += char;
        index += 1;
      }
      continue;
    }
    if (char === '`') {
      out += char;
      index += 1;
      while (index < text.length && text[index] !== '`') {
        if (text[index] === '\\') {
          out += '  ';
          index += 2;
          continue;
        }
        if (text[index] === '$' && text[index + 1] === '{') {
          let depth = 0;
          out += '${';
          index += 2;
          depth = 1;
          while (index < text.length && depth > 0) {
            if (text[index] === '{') depth += 1;
            if (text[index] === '}') depth -= 1;
            out += text[index];
            index += 1;
          }
          continue;
        }
        out += ' ';
        index += 1;
      }
      if (index < text.length) {
        out += char;
        index += 1;
      }
      continue;
    }
    out += char;
    index += 1;
  }
  return out;
}

/** Text with comments removed and literal prose blanked out. */
export function scannableText(text: string): string {
  return stripLiteralText(stripComments(text));
}

/**
 * Scannable text split by line, plus the raw lines. The `justified:` opt-out is
 * a REVIEWED comment, so it must be read from the raw text: `stripComments`
 * blanks it inside the scannable copy.
 */
export function scannableLines(text: string): { code: string; raw: string }[] {
  const code = scannableText(text).split('\n');
  const raw = text.split('\n');
  return code.map((line, index) => ({ code: line, raw: raw[index] ?? '' }));
}

/** A finding rendered as `path:line detail` so a failure names the site. */
export function finding(path: string, line: number, detail: string): string {
  return `${repoRelative(path)}:${line} ${detail}`;
}

/** Reads one file for a scanner; unreadable files are a finding, never silence. */
export function readScanned(path: string): string {
  return readFileSync(path, 'utf8');
}
