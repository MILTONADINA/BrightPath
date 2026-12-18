/**
 * INV-VERIFY-217: every effectful portal save unit (receipt-census-scan.ts) is
 * in `receipt-census.json` as exactly one of:
 * - `suites`: named G5.2 receipt suites that exist, drive (in executable code,
 *   not comments or labels) a 5xx, a 408, a lost answer and a coded 4xx
 *   refusal, and statically reach the unit;
 * - `unreachable`: no module reachable from main.tsx imports it;
 * - `exception`: a reviewed reason why INV-VERIFY-191 does not apply;
 * - `residue`: not yet reviewed, ratcheted by RESIDUE_CEILING (lower it when a
 *   unit is covered; never raise it to admit a new effectful screen).
 * A unit missing from the census, or a census entry that is no longer a unit,
 * fails.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import census from './receipt-census.json';
import intentless from './intentless-writers.json';
import {
  PORTAL_SRC,
  isIntentlessWriterSource,
  isSaveUnitSource,
  reachableFrom,
  receiptSuiteGaps,
  scanIntentlessWriters,
  scanSaveUnits,
} from './receipt-census-scan';

export const RESIDUE_CEILING = 167;

/**
 * Receipt suites that predate the 408 / coded-4xx requirement and do not yet
 * drive those cases. Exact and shrink-only: a suite that gains the case must
 * leave this list, and no suite may join it.
 */
const LEGACY_CASE_GAPS: Record<string, string[]> = {
  'pages/finance/collection/AllocationForm.g52-commit-receipt.test.tsx': ['drives no 408 answer', 'drives no coded 4xx refusal'],
  'pages/finance/collection/FeeDraftEditor.g52-commit-receipt.test.tsx': ['drives no 408 answer', 'drives no coded 4xx refusal'],
  'pages/finance/collection/FeeItemEditor.g52-commit-receipt.test.tsx': ['drives no 408 answer', 'drives no coded 4xx refusal'],
  'pages/finance/collection/FeePublishDialog.g52-commit-receipt.test.tsx': ['drives no 408 answer', 'drives no coded 4xx refusal'],
  'pages/finance/collection/ObligationIssuePage.g52-commit-receipt.test.tsx': ['drives no 408 answer', 'drives no coded 4xx refusal'],
  'pages/finance/collection/ReversalQueue.g52-commit-receipt.test.tsx': ['drives no 408 answer', 'drives no coded 4xx refusal'],
  'pages/finance/collection/ReversalRequestForm.g52-commit-receipt.test.tsx': ['drives no 408 answer', 'drives no coded 4xx refusal'],
  'tests/components/fees/g52-manual-payment-receipt.test.tsx': ['drives no 408 answer', 'drives no coded 4xx refusal'],
  'tests/components/fees/g52-record-payment-receipt.test.tsx': ['drives no 408 answer'],
  'tests/pages/attendance/g52-commit-receipt.test.tsx': ['drives no 408 answer', 'drives no coded 4xx refusal'],
  'tests/pages/finance/g52-corrections-receipt.test.tsx': ['drives no 408 answer', 'drives no coded 4xx refusal'],
  'tests/pages/finance/g52-settlement-receipt.test.tsx': ['drives no 408 answer', 'drives no coded 4xx refusal'],
  'tests/pages/grades/g52-commit-receipt.test.tsx': ['drives no 408 answer', 'drives no coded 4xx refusal'],
  'tests/pages/grades/g52-grade-correction-receipt.test.tsx': ['drives no 408 answer', 'drives no coded 4xx refusal'],
  'tests/pages/grades/g52-grade-receipt.test.tsx': ['drives no 408 answer', 'drives no coded 4xx refusal'],
  'tests/pages/grades/g52-review-receipt.test.tsx': ['drives no 408 answer', 'drives no coded 4xx refusal'],
};

type Entry = { suites?: string[]; unreachable?: string; exception?: string; residue?: string };
const entries = census.units as Record<string, Entry>;
const units = scanSaveUnits();
const kindOf = (entry: Entry) => Object.keys(entry);

describe('INV-VERIFY-217 receipt census of effectful portal saves', () => {
  it('lists every effectful save unit and nothing else', () => {
    expect(units.length).toBeGreaterThan(0);
    expect(units.filter((unit) => !(unit in entries))).toEqual([]);
    expect(Object.keys(entries).filter((unit) => !units.includes(unit))).toEqual([]);
  });

  it('gives each unit exactly one disposition with a stated reason', () => {
    const bad = Object.entries(entries).filter(([, entry]) => {
      const kinds = kindOf(entry);
      if (kinds.length !== 1) return true;
      if (kinds[0] === 'suites') return !Array.isArray(entry.suites) || entry.suites.length === 0;
      const reason = entry[kinds[0] as 'unreachable' | 'exception' | 'residue'];
      return !['unreachable', 'exception', 'residue'].includes(kinds[0]) || typeof reason !== 'string' || reason.length < 40;
    });
    expect(bad.map(([unit]) => unit)).toEqual([]);
  });

  it('names only receipt suites that exist, drive a 5xx, a 408, a lost answer and a coded 4xx, and reach the unit', () => {
    const problems: string[] = [];
    const legacySeen = new Map<string, string[]>();
    const reach = new Map<string, Set<string>>();
    for (const [unit, entry] of Object.entries(entries)) {
      for (const suite of entry.suites ?? []) {
        if (!existsSync(join(PORTAL_SRC, suite))) {
          problems.push(`${unit}: ${suite} does not exist`);
          continue;
        }
        const gaps = receiptSuiteGaps(readFileSync(join(PORTAL_SRC, suite), 'utf8'));
        legacySeen.set(suite, gaps.filter((gap) => LEGACY_CASE_GAPS[suite]?.includes(gap)));
        for (const gap of gaps.filter((g) => !LEGACY_CASE_GAPS[suite]?.includes(g))) {
          problems.push(`${unit}: ${suite} ${gap}`);
        }
        if (!reach.has(suite)) reach.set(suite, reachableFrom(suite));
        if (!reach.get(suite)?.has(unit)) problems.push(`${unit}: ${suite} does not import it`);
      }
    }
    expect(problems).toEqual([]);
    expect(Object.fromEntries([...legacySeen].filter(([, gaps]) => gaps.length > 0))).toEqual(LEGACY_CASE_GAPS);
  });

  it('marks unreachable only what no module reachable from main.tsx imports', () => {
    const live = reachableFrom('main.tsx');
    expect(live.size).toBeGreaterThan(1000);
    const wired = Object.entries(entries).filter(([unit, entry]) => entry.unreachable && live.has(unit));
    expect(wired.map(([unit]) => unit)).toEqual([]);
  });

  it('never lets a residue reason claim the unit is compliant: residue is unproven by definition', () => {
    const claims = Object.entries(entries).filter(([, entry]) => /\bcompliant\b/i.test(entry.residue ?? ''));
    expect(claims.map(([unit]) => unit)).toEqual([]);
  });

  it('never lets the unreviewed residue grow, and is lowered when it shrinks', () => {
    const residue = Object.values(entries).filter((entry) => entry.residue).length;
    expect(residue).toBe(RESIDUE_CEILING);
  });
});

describe('INV-VERIFY-217 named debt: intent-less portal writers', () => {
  it('names every writer that sends a mutating call without minting an intent, and nothing else', () => {
    const writers = scanIntentlessWriters();
    expect(writers.filter((unit) => units.includes(unit))).toEqual([]);
    expect(writers.filter((path) => !intentless.writers.includes(path))).toEqual([]);
    expect(intentless.writers.filter((path) => !writers.includes(path))).toEqual([]);
  });
});

describe('INV-VERIFY-217 census scanner on planted sources', () => {
  it('counts a file that mints an intent and sends it, and nothing that does only one', () => {
    expect(isSaveUnitSource("const id = newIntentId(); post(url, b, { headers: { 'Idempotency-Key': id } });")).toBe(true);
    expect(isSaveUnitSource('const key = crypto.randomUUID(); send({ intent_id: key });')).toBe(true);
    expect(isSaveUnitSource('const rowKey = crypto.randomUUID();')).toBe(false);
    expect(isSaveUnitSource("headers: { 'Idempotency-Key': props.intentId }")).toBe(false);
  });

  it('counts as an intent-less writer only a mutating call with no minted intent', () => {
    expect(isIntentlessWriterSource('await backendApi.post(`/v1/x`, body);')).toBe(true);
    expect(isIntentlessWriterSource("fetch(url, { method: 'DELETE' });")).toBe(true);
    expect(isIntentlessWriterSource('await backendApi.get(`/v1/x`);')).toBe(false);
    expect(isIntentlessWriterSource('// backendApi.post(`/v1/x`) moved away')).toBe(false);
    expect(isIntentlessWriterSource("const id = newIntentId(); http.post(u, b, { headers: { 'Idempotency-Key': id } });")).toBe(false);
  });

  it('flags a receipt suite that drives no 5xx, no 408, no lost answer, no coded 4xx or no contract', () => {
    const full = [
      '// G5.2',
      "it.each([['a 503', answered(503)], ['a 408', answered(408)], ['no answer', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })]]);",
      "it('a coded 409', () => post.mockRejectedValueOnce(answered(409, { error: { code: 'X.Y.CONFLICT' } })));",
    ].join('\n');
    expect(receiptSuiteGaps(full)).toEqual([]);
    expect(receiptSuiteGaps(full.replace('answered(503)', 'answered(499)'))).toEqual(['drives no 5xx answer']);
    expect(receiptSuiteGaps(full.replace('answered(408)', 'answered(499)'))).toEqual(['drives no 408 answer']);
    expect(receiptSuiteGaps(full.replace("code: 'ERR_NETWORK'", "code: 'X'").replace('Network Error', 'x'))).toEqual(['drives no lost answer']);
    expect(receiptSuiteGaps(full.replace("{ error: { code: 'X.Y.CONFLICT' } }", '{}'))).toEqual(['drives no coded 4xx refusal']);
    expect(receiptSuiteGaps(full.replace('// G5.2', ''))).toEqual(['names no G5.2 / INV-VERIFY-191 contract']);
  });

  it('never counts a case named only in a comment, a test label or an unused helper', () => {
    const bare = "// G5.2\nit('a coded 409', () => post.mockRejectedValueOnce(answered(409, { error: { code: 'X.Y' } })));";
    const lost = "\n['no answer', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],";
    const cases = "\n['a 408', answered(408)], ['a 502', answered(502)],";
    expect(receiptSuiteGaps(bare + lost + cases)).toEqual([]);
    expect(receiptSuiteGaps(`${bare + cases}\n// a network error case used to be here`)).toEqual(['drives no lost answer']);
    expect(receiptSuiteGaps(`${bare + cases}\n/* new Error('Network Error') */`)).toEqual(['drives no lost answer']);
    expect(receiptSuiteGaps(`${bare + lost}\nit('a 502 and a 408 are not confirmed', run);`)).toEqual([
      'drives no 5xx answer',
      'drives no 408 answer',
    ]);
    const unusedHelper = "\nconst networkDrop = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });";
    expect(receiptSuiteGaps(bare + cases + unusedHelper)).toEqual(['drives no lost answer']);
    expect(receiptSuiteGaps(`${bare + cases + unusedHelper}\nit('drops', () => post.mockRejectedValueOnce(networkDrop()));`)).toEqual([]);
    expect(receiptSuiteGaps("// G5.2\nit('a coded 409 refusal', () => post.mockRejectedValueOnce(answered(400)));" + lost + cases)).toEqual([
      'drives no coded 4xx refusal',
    ]);
  });
});
