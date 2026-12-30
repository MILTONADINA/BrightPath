import {
  finding,
  readScanned,
  stripComments,
  walkSourceFiles,
} from './invariant-source-scan.spec-helper';
import { tenantDayStartUtc } from '../tenant-timezone.util';

/**
 * INV-TIME-001 — a calendar day MUST come from the tenant's timezone.
 *
 * The falsifier is a day derived from the CURRENT clock: UTC, the server's zone
 * and the device's zone all disagree with a tenant in another zone, so a school
 * day, due day or reporting day is wrong for at least part of every day. The
 * tenant-day helpers (apps/portal/src/lib/date/tenant-day.ts,
 * backend/src/common/tenant-timezone.util.ts) are the only source of a day.
 *
 * The scan covers backend, portal and edge sources. A site that derives a day
 * from the current instant may survive only with an inline `justified:` comment
 * naming why the value is not a calendar day (for example a download filename
 * stamp), so an exemption is reviewed in the diff instead of being invisible.
 */

const CLOCK_DAY_PATTERNS = [
  /new Date\(\)\.toISOString\(\)\.(?:slice|substring|substr)\(\s*0\s*,\s*10\s*\)/g,
  /new Date\(\)\.toISOString\(\)\.split\(\s*['"]T['"]\s*\)\[\s*0\s*\]/g,
  /format\(\s*new Date\(\)\s*,\s*['"]yyyy-MM-dd['"]\s*\)/g,
  /DateTime\.now\(\)\.toIso8601String\(\)\.(?:substring\(\s*0\s*,\s*10\s*\)|split\(\s*'T'\s*\)\.first)/g,
];

const ROOTS: { root: string; extensions: readonly string[] }[] = [
  { root: 'backend/src', extensions: ['.ts'] },
  { root: 'apps/portal/src', extensions: ['.ts', '.tsx'] },
  { root: 'apps/flutter/lib', extensions: ['.dart'] },
  { root: 'supabase/functions', extensions: ['.ts'] },
];

export interface ClockDayFinding {
  line: number;
  detail: string;
}

/** Day-of-now derivations in one source text, ignoring `justified:` lines. */
export function clockDerivedDays(text: string): ClockDayFinding[] {
  const found: ClockDayFinding[] = [];
  const codeLines = stripComments(text).split('\n');
  const rawLines = text.split('\n');
  codeLines.forEach((code, index) => {
    const raw = rawLines[index] ?? '';
    const previous = rawLines[index - 1] ?? '';
    if (raw.includes('justified:') || previous.includes('justified:')) return;
    if (
      CLOCK_DAY_PATTERNS.some((pattern) =>
        new RegExp(pattern.source).test(code),
      )
    ) {
      found.push({ line: index + 1, detail: raw.trim().slice(0, 120) });
    }
  });
  return found;
}

describe('INV-TIME-001 a calendar day comes from the tenant timezone', () => {
  it('INV-TIME-001: the scanner flags an ISO slice, a split and a device-zone format', () => {
    const leaking = [
      'const day = new Date().toISOString().slice(0, 10);',
      "const day = new Date().toISOString().split('T')[0];",
      'const day = format(new Date(), "yyyy-MM-dd");',
    ].join('\n');
    expect(clockDerivedDays(leaking)).toHaveLength(3);
  });

  it('INV-TIME-001: the scanner admits a stored instant, the tenant helper and a justified label', () => {
    const clean = [
      'const day = tenantToday(locale.timezone);',
      'const day = row.session_date.toISOString().slice(0, 10);',
      'const name = `export-${new Date().toISOString()}.csv`;',
      'const label = new Date().toISOString().slice(0, 10); // justified: fixture only',
    ].join('\n');
    expect(clockDerivedDays(clean)).toEqual([]);
  });

  it('INV-TIME-001: no backend, portal or edge module derives a day from the current clock', () => {
    const violations: string[] = [];
    for (const { root, extensions } of ROOTS) {
      for (const path of walkSourceFiles(root, extensions)) {
        const text = readScanned(path);
        for (const hit of clockDerivedDays(text)) {
          violations.push(
            finding(path, hit.line, `day from current clock: ${hit.detail}`),
          );
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('INV-TIME-001: the tenant-zone day boundary is a different day from the UTC slice', () => {
    // 22:30 UTC is 01:30 the NEXT day in Nairobi: the exact R121 window in
    // which a UTC-derived day marks today's invoice overdue.
    const instant = new Date('2026-11-20T22:30:00.000Z');
    expect(instant.toISOString().slice(0, 10)).toBe('2026-11-20');
    expect(
      new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(
        instant,
      ),
    ).toBe('2026-11-21');
    expect(tenantDayStartUtc('Africa/Nairobi', instant).toISOString()).toBe(
      '2026-11-20T21:00:00.000Z',
    );
  });
});
