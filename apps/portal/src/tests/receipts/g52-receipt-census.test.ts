/**
 * INV-VERIFY-217: every effectful portal save unit (receipt-census-scan.ts) is
 * in `receipt-census.json` as exactly one of:
 * - `suites`: named G5.2 receipt suites that exist, drive a 5xx and a lost
 *   answer, and statically reach the unit;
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
import { PORTAL_SRC, isSaveUnitSource, reachableFrom, receiptSuiteGaps, scanSaveUnits } from './receipt-census-scan';

export const RESIDUE_CEILING = 193;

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

  it('names only receipt suites that exist, drive a 5xx and a lost answer, and reach the unit', () => {
    const problems: string[] = [];
    const reach = new Map<string, Set<string>>();
    for (const [unit, entry] of Object.entries(entries)) {
      for (const suite of entry.suites ?? []) {
        if (!existsSync(join(PORTAL_SRC, suite))) {
          problems.push(`${unit}: ${suite} does not exist`);
          continue;
        }
        for (const gap of receiptSuiteGaps(readFileSync(join(PORTAL_SRC, suite), 'utf8'))) {
          problems.push(`${unit}: ${suite} ${gap}`);
        }
        if (!reach.has(suite)) reach.set(suite, reachableFrom(suite));
        if (!reach.get(suite)?.has(unit)) problems.push(`${unit}: ${suite} does not import it`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('marks unreachable only what no module reachable from main.tsx imports', () => {
    const live = reachableFrom('main.tsx');
    expect(live.size).toBeGreaterThan(1000);
    const wired = Object.entries(entries).filter(([unit, entry]) => entry.unreachable && live.has(unit));
    expect(wired.map(([unit]) => unit)).toEqual([]);
  });

  it('never lets the unreviewed residue grow, and is lowered when it shrinks', () => {
    const residue = Object.values(entries).filter((entry) => entry.residue).length;
    expect(residue).toBe(RESIDUE_CEILING);
  });
});

describe('INV-VERIFY-217 census scanner on planted sources', () => {
  it('counts a file that mints an intent and sends it, and nothing that does only one', () => {
    expect(isSaveUnitSource("const id = newIntentId(); post(url, b, { headers: { 'Idempotency-Key': id } });")).toBe(true);
    expect(isSaveUnitSource('const key = crypto.randomUUID(); send({ intent_id: key });')).toBe(true);
    expect(isSaveUnitSource('const rowKey = crypto.randomUUID();')).toBe(false);
    expect(isSaveUnitSource("headers: { 'Idempotency-Key': props.intentId }")).toBe(false);
  });

  it('flags a receipt suite that drives no 5xx, no lost answer or no contract', () => {
    const full = "// G5.2\nanswered(503); Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });";
    expect(receiptSuiteGaps(full)).toEqual([]);
    expect(receiptSuiteGaps(full.replace('503', '409'))).toEqual(['drives no 5xx answer']);
    expect(receiptSuiteGaps("// G5.2\nanswered(500);")).toEqual(['drives no lost answer']);
    expect(receiptSuiteGaps("answered(500); ERR_NETWORK")).toEqual(['names no G5.2 / INV-VERIFY-191 contract']);
  });
});
