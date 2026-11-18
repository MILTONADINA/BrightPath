/**
 * Linear-time global replace and test for scrub patterns that begin with an
 * unbounded run of one character class, such as the email shape
 * `/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g` (CWE-1333; SEC-F18 and
 * its siblings).
 *
 * V8 tries a global pattern at every offset. On a long run of class
 * characters with no match (50,000 letters and no `@`), each attempt reads to
 * the end of the run before failing, so the whole replace is quadratic and
 * blocks the event loop. A `RunAnchoredPattern` is a drop-in `RegExp` for
 * `String.prototype.replace` and `test` that tries the same pattern, sticky,
 * at most once per run: at the first offset of the run, or where the previous
 * match ended, at which `canStart` holds. If that attempt fails, the rest of
 * the run is skipped. Every attempt costs about the length of one run plus
 * what follows it, so the scan is linear.
 *
 * Contract (each use must satisfy it; its spec checks the output against the
 * plain global pattern on a random corpus):
 *  - every match begins with one or more `isRunChar` characters;
 *  - `canStart(text, i)` is exactly the pattern's zero-width prefix at `i`
 *    (`() => true` when there is none, `wordBoundary` for a leading `\b`);
 *  - for two offsets j < k in the same run where `canStart` holds, a match at
 *    k implies a match at j. This holds when the run part must consume the
 *    whole run (the next token is a character outside the class, or the class
 *    quantifier is greedy to the end of the run) and nothing after it depends
 *    on where the run part began.
 *
 * Only `replace` (string marker or replacer function; no `$` substitutions)
 * and `test` are overridden. Do not use other RegExp methods on it.
 */

export type CodeUnitPredicate = (code: number) => boolean;
export type StartPredicate = (text: string, index: number) => boolean;
type Replacer = (substring: string, ...args: unknown[]) => string;

/** Membership test for a single-code-unit character class, cached per code unit. */
export function charClass(single: RegExp): CodeUnitPredicate {
  const cache = new Uint8Array(0x10000);
  return (code) => {
    let entry = cache[code];
    if (entry === 0) {
      entry = single.test(String.fromCharCode(code)) ? 1 : 2;
      cache[code] = entry;
    }
    return entry === 1;
  };
}

const isWordChar = charClass(/\w/);

/** `\b` at `index` (non-Unicode mode: word characters are [A-Za-z0-9_]). */
export const wordBoundary: StartPredicate = (text, index) =>
  (index > 0 && isWordChar(text.charCodeAt(index - 1))) !==
  (index < text.length && isWordChar(text.charCodeAt(index)));

export class RunAnchoredPattern extends RegExp {
  private readonly attempt: RegExp;

  constructor(
    pattern: RegExp,
    private readonly isRunChar: CodeUnitPredicate,
    private readonly canStart: StartPredicate = () => true,
  ) {
    super(pattern.source, pattern.flags);
    this.attempt = new RegExp(
      pattern.source,
      `${pattern.flags.replace(/[gy]/g, '')}y`,
    );
  }

  /** Every match a global replace would make, in order. */
  private *matches(text: string): Generator<RegExpExecArray> {
    let index = 0;
    while (index < text.length) {
      if (
        !this.isRunChar(text.charCodeAt(index)) ||
        !this.canStart(text, index)
      ) {
        index += 1;
        continue;
      }
      this.attempt.lastIndex = index;
      const found = this.attempt.exec(text);
      if (found !== null) {
        yield found;
        index += Math.max(found[0].length, 1);
        continue;
      }
      while (index < text.length && this.isRunChar(text.charCodeAt(index))) {
        index += 1;
      }
    }
  }

  override [Symbol.replace](
    text: string,
    replacement: string | Replacer,
  ): string {
    if (typeof replacement === 'string' && replacement.includes('$')) {
      throw new Error('RunAnchoredPattern does not support $ substitutions');
    }
    let out = '';
    let kept = 0;
    for (const found of this.matches(text)) {
      const marker =
        typeof replacement === 'string'
          ? replacement
          : replacement(found[0], ...found.slice(1), found.index, text);
      out += text.slice(kept, found.index) + marker;
      kept = found.index + found[0].length;
    }
    return out + text.slice(kept);
  }

  override test(text: string): boolean {
    return !this.matches(String(text)).next().done;
  }
}
