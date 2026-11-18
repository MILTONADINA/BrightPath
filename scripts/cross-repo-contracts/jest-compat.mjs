// Minimal jest-compatible `expect` over node:assert, so assertions moved out of
// backend jest specs keep their exact matcher semantics (INV-VERIFY-010).
// Every matcher throws an AssertionError on mismatch; unknown matchers do not
// exist, so a mistyped matcher is a TypeError, never a silent pass.
import assert from 'node:assert/strict';
import { isDeepStrictEqual, inspect } from 'node:util';
import { describe, it as nodeIt } from 'node:test';

// jest toEqual: recursive equality that ignores undefined-valued properties
// and object prototypes, but not array holes vs values or primitive types.
function plain(v) {
  if (Array.isArray(v)) return v.map(plain);
  if (v instanceof Set) return new Set([...v].map(plain));
  if (v instanceof Map) return new Map([...v].map(([k, x]) => [plain(k), plain(x)]));
  if (v instanceof RegExp || v instanceof Date) return v;
  if (v && typeof v === 'object') {
    const o = {};
    for (const k of Object.keys(v)) if (v[k] !== undefined) o[k] = plain(v[k]);
    return o;
  }
  return v;
}
// jest asymmetric matchers (expect.arrayContaining) inside toEqual: only when
// the expected tree holds one does equality recurse structurally; otherwise it
// is exactly the deep-strict comparison above.
class Asymmetric {
  constructor(name, sample, match) { Object.assign(this, { name, sample, match }); }
  [inspect.custom]() { return `${this.name}(${inspect(this.sample, { depth: 3 })})`; }
}
const hasAsym = (v) => v instanceof Asymmetric
  || (Array.isArray(v) ? v.some(hasAsym) : v && typeof v === 'object' && !(v instanceof RegExp) && !(v instanceof Date)
    && Object.getPrototypeOf(v) === Object.prototype && Object.values(v).some(hasAsym));
function equals(a, b) {
  if (!hasAsym(b)) return isDeepStrictEqual(plain(a), plain(b));
  if (b instanceof Asymmetric) return b.match(a);
  if (Array.isArray(b)) return Array.isArray(a) && a.length === b.length && b.every((e, i) => equals(a[i], e));
  if (!a || typeof a !== 'object' || Array.isArray(a)) return false;
  const ka = Object.keys(a).filter((k) => a[k] !== undefined).sort();
  const kb = Object.keys(b).filter((k) => b[k] !== undefined).sort();
  return isDeepStrictEqual(ka, kb) && kb.every((k) => equals(a[k], b[k]));
}

function matchesObject(actual, expected) {
  if (Array.isArray(expected)) {
    return Array.isArray(actual) && actual.length === expected.length
      && expected.every((e, i) => matchesObject(actual[i], e));
  }
  if (expected && typeof expected === 'object' && !(expected instanceof RegExp) && !(expected instanceof Date)) {
    if (!actual || typeof actual !== 'object') return false;
    return Object.keys(expected).every((k) => k in actual && matchesObject(actual[k], expected[k]));
  }
  return equals(actual, expected);
}

const contains = (a, x) =>
  typeof a === 'string' ? a.includes(x) : Array.from(a).some((e) => e === x);

const MATCHERS = {
  toBe: (a, e) => [Object.is(a, e), `toBe ${inspect(e)}`],
  toEqual: (a, e) => [equals(a, e), `toEqual ${inspect(e, { depth: 4 })}`],
  toMatchObject: (a, e) => [matchesObject(a, e), `toMatchObject ${inspect(e, { depth: 4 })}`],
  toMatch: (a, e) => {
    assert.equal(typeof a, 'string', 'toMatch needs a string');
    return [typeof e === 'string' ? a.includes(e) : e.test(a), `toMatch ${e}`];
  },
  toContain: (a, e) => [contains(a, e), `toContain ${inspect(e)}`],
  toBeNull: (a) => [a === null, 'toBeNull'],
  toBeUndefined: (a) => [a === undefined, 'toBeUndefined'],
  toBeDefined: (a) => [a !== undefined, 'toBeDefined'],
  toBeTruthy: (a) => [Boolean(a), 'toBeTruthy'],
  toBeFalsy: (a) => [!a, 'toBeFalsy'],
  toBeGreaterThan: (a, e) => [a > e, `toBeGreaterThan ${e}`],
  toBeGreaterThanOrEqual: (a, e) => [a >= e, `toBeGreaterThanOrEqual ${e}`],
  toBeLessThan: (a, e) => [a < e, `toBeLessThan ${e}`],
  toBeLessThanOrEqual: (a, e) => [a <= e, `toBeLessThanOrEqual ${e}`],
  toHaveLength: (a, e) => [a != null && a.length === e, `toHaveLength ${e}`],
  toThrow: (fn, e) => {
    try { fn(); } catch (err) {
      if (e === undefined) return [true, 'toThrow'];
      const msg = err?.message ?? String(err);
      const ok = typeof e === 'string' ? msg.includes(e) : e instanceof RegExp ? e.test(msg) : err instanceof e;
      return [ok, `toThrow ${e}`];
    }
    return [false, 'toThrow'];
  },
};

export function expect(actual) {
  const build = (negate) => {
    const api = {};
    for (const [name, fn] of Object.entries(MATCHERS)) {
      api[name] = (...args) => {
        const [pass, what] = fn(actual, ...args);
        if (pass === negate) {
          throw new assert.AssertionError({
            message: `expected ${inspect(actual, { depth: 3, maxStringLength: 400 })} ${negate ? 'not ' : ''}${what}`,
          });
        }
      };
    }
    return api;
  };
  return Object.assign(build(false), { not: build(true) });
}
expect.arrayContaining = (sample) => new Asymmetric('ArrayContaining', sample,
  (actual) => Array.isArray(actual) && sample.every((e) => actual.some((x) => equals(x, e))));

// jest's %s / %p / %d / %i title interpolation for it.each over row arrays.
function title(t, row) {
  const args = Array.isArray(row) ? [...row] : [row];
  return t.replace(/%[sdipj#%]/g, (m) => (m === '%%' ? '%' : inspect(args.shift() ?? '')).replace(/^'(.*)'$/, '$1'));
}
export const it = Object.assign((name, fn) => nodeIt(name, () => fn()), {
  each: (rows) => (t, fn) => {
    for (const row of rows) nodeIt(title(t, row), () => (Array.isArray(row) ? fn(...row) : fn(row)));
  },
});
export const test = it;
export { describe };
