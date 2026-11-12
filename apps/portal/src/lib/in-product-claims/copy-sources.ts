/**
 * Pure extraction of user-visible portal copy for the in-product claims check
 * (feature 08 FR-007, INV-TRUTH-042). No I/O: the release script reads the
 * files and hands their contents here.
 *
 * Two copy sources exist in the portal:
 *  - translation catalogues (src/i18n/languages/<lng>/<namespace>.json): every
 *    string leaf is copy, keyed by its dotted path;
 *  - pricing/plan components, whose hard-coded string literals, template
 *    literal text and JSX text are copy, keyed by line number.
 * The source extractor is a lexical heuristic, not a parser: it may report
 * a code string as copy (a false positive a reviewer withdraws by evidence or
 * by rewording) but it drops no string literal or JSX text it can see.
 */

export interface InProductCopyEntry {
  /** Repository-relative file the copy came from. */
  readonly source: string;
  /** Catalogue key path, or `L<line>` for a source file. */
  readonly key: string;
  readonly text: string;
}

const MAX_DEPTH = 32;

/** Every string leaf of a translation catalogue, keyed by its dotted path. */
export function flattenCatalogue(source: string, catalogue: unknown): InProductCopyEntry[] {
  const entries: InProductCopyEntry[] = [];
  const walk = (node: unknown, path: string, depth: number): void => {
    if (depth > MAX_DEPTH) return;
    if (typeof node === 'string') {
      entries.push({ source, key: path, text: node });
    } else if (Array.isArray(node)) {
      node.forEach((child, i) => walk(child, path ? `${path}.${i}` : String(i), depth + 1));
    } else if (node !== null && typeof node === 'object') {
      for (const [k, child] of Object.entries(node as Record<string, unknown>)) {
        walk(child, path ? `${path}.${k}` : k, depth + 1);
      }
    }
  };
  walk(catalogue, '', 0);
  return entries;
}

/** Blank comments while keeping offsets (and so line numbers) intact. */
function blankComments(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[\s;{}(),])\/\/[^\n]*/g, (m, lead: string) => lead + ' '.repeat(m.length - lead.length));
}

/** Blank `import ... from '...'` and `export ... from '...'` module specifiers. */
function blankModuleSpecifiers(code: string): string {
  return code.replace(
    /^(\s*(?:import|export)\b[^\n]*?\bfrom\s*)(["'][^"'\n]*["'])/gm,
    (_m, head: string, spec: string) => head + ' '.repeat(spec.length),
  ).replace(/^(\s*import\s*)(["'][^"'\n]*["'])/gm, (_m, head: string, spec: string) => head + ' '.repeat(spec.length));
}

function lineAt(code: string, offset: number): number {
  let line = 1;
  for (let i = 0; i < offset; i += 1) if (code.charCodeAt(i) === 10) line += 1;
  return line;
}

const HAS_LETTER = /\p{L}/u;

/**
 * String literals, template-literal text (interpolations removed) and JSX text
 * of one pricing/plan source file, each keyed `L<line>`.
 */
export function extractSourceCopy(source: string, rawCode: string): InProductCopyEntry[] {
  const code = blankModuleSpecifiers(blankComments(rawCode));
  const entries: InProductCopyEntry[] = [];
  const push = (offset: number, text: string): void => {
    const trimmed = text.replace(/\s+/g, ' ').trim();
    if (trimmed.length < 2 || !HAS_LETTER.test(trimmed)) return;
    entries.push({ source, key: `L${lineAt(code, offset)}`, text: trimmed });
  };
  for (const m of code.matchAll(/(["'])((?:\\.|(?!\1)[^\\\n])*)\1/g)) {
    push(m.index ?? 0, m[2]);
  }
  for (const m of code.matchAll(/`((?:\\.|[^\\`])*)`/g)) {
    push(m.index ?? 0, m[1].replace(/\$\{[^}]*\}/g, ' '));
  }
  for (const m of code.matchAll(/>([^<>{}]+)</g)) {
    push(m.index ?? 0, m[1]);
  }
  return entries;
}
