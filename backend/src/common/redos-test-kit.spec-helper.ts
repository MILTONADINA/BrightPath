/**
 * Shared kit for the SEC-F3/F18/F19/F21 linear-time specs (CWE-1333).
 *
 * `elapsedMs` times one synchronous call. A pathological input of 50,000+
 * characters that took seconds under the old backtracking pattern must finish
 * inside `LINEAR_BUDGET_MS`, which is generous for a linear scan on a slow CI
 * runner and far below the quadratic cost.
 *
 * `randomCorpus` builds short strings over an alphabet that exercises a
 * pattern's edge cases, so the new form can be compared against the old
 * pattern, used here only as the reference oracle on inputs too short to be
 * slow. A fixed-seed generator keeps a failure reproducible.
 */
export const LINEAR_BUDGET_MS = 250;

export function elapsedMs(run: () => unknown): number {
  const started = process.hrtime.bigint();
  run();
  return Number(process.hrtime.bigint() - started) / 1e6;
}

export function randomCorpus(
  alphabet: readonly string[],
  count: number,
  maxTokens: number,
  seed = 20261118,
): string[] {
  let state = seed >>> 0;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  const out: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const length = Math.floor(next() * (maxTokens + 1));
    let text = '';
    for (let j = 0; j < length; j += 1) {
      text += alphabet[Math.floor(next() * alphabet.length)];
    }
    out.push(text);
  }
  return out;
}

/** Inputs whose outputs differ between `actual` and `expected`. */
export function mismatches<T>(
  corpus: readonly string[],
  actual: (value: string) => T,
  expected: (value: string) => T,
): string[] {
  return corpus.filter((value) => actual(value) !== expected(value));
}
