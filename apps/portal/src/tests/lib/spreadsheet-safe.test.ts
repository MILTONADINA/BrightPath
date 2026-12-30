/**
 * Tests for lib/spreadsheet-safe.ts — CSV / spreadsheet formula-injection
 * neutralization (R75, MEDIUM).
 */

import { describe, it, expect } from 'vitest';
import { neutralizeSpreadsheetValue, neutralizeSpreadsheetRow } from '@/lib/spreadsheet-safe';

describe('lib/spreadsheet-safe.ts', () => {
  describe('neutralizeSpreadsheetValue', () => {
    it.each(['\nplain', '\n=1+1', '  =1+1', ' \t+1', '\u00a0@SUM(A1)'])(
      'neutralizes leading LF and whitespace-hidden operators: %j',
      (payload) => {
        expect(neutralizeSpreadsheetValue(payload)).toBe(`'${payload}`);
      }
    );

    it("prefixes a single quote to a value starting with '=' (formula)", () => {
      expect(neutralizeSpreadsheetValue('=1+1')).toBe("'=1+1");
    });

    it("neutralizes a value starting with '+'", () => {
      expect(neutralizeSpreadsheetValue('+1+1')).toBe("'+1+1");
    });

    it("neutralizes a value starting with '-'", () => {
      expect(neutralizeSpreadsheetValue('-1+1')).toBe("'-1+1");
    });

    it("neutralizes a value starting with '@'", () => {
      expect(neutralizeSpreadsheetValue('@SUM(A1)')).toBe("'@SUM(A1)");
    });

    it('neutralizes a value starting with a leading TAB (0x09)', () => {
      expect(neutralizeSpreadsheetValue('\t=cmd')).toBe("'\t=cmd");
    });

    it('neutralizes a value starting with a leading CR (0x0d)', () => {
      expect(neutralizeSpreadsheetValue('\r=cmd')).toBe("'\r=cmd");
    });

    it('neutralizes a real-world DDE payload', () => {
      const payload = '=cmd|"/C calc"!A0';
      expect(neutralizeSpreadsheetValue(payload)).toBe(`'${payload}`);
    });

    it('passes a normal string through unchanged', () => {
      expect(neutralizeSpreadsheetValue('Greenfield School')).toBe('Greenfield School');
    });

    it('does not touch a hyphen in the middle of a string', () => {
      expect(neutralizeSpreadsheetValue('Room A-1')).toBe('Room A-1');
    });

    it('passes a number through unchanged (no coercion)', () => {
      expect(neutralizeSpreadsheetValue(42)).toBe(42);
      expect(neutralizeSpreadsheetValue(-5)).toBe(-5);
    });

    it('passes booleans, null, and undefined through unchanged', () => {
      expect(neutralizeSpreadsheetValue(true)).toBe(true);
      expect(neutralizeSpreadsheetValue(null)).toBe(null);
      expect(neutralizeSpreadsheetValue(undefined)).toBe(undefined);
    });

    it('passes a Date through unchanged', () => {
      const d = new Date('2026-01-01T00:00:00Z');
      expect(neutralizeSpreadsheetValue(d)).toBe(d);
    });

    it('passes an empty string through unchanged', () => {
      expect(neutralizeSpreadsheetValue('')).toBe('');
    });
  });

  describe('neutralizeSpreadsheetRow', () => {
    it('neutralizes every dangerous string value but leaves the rest', () => {
      const row = {
        'School Name': '=HYPERLINK(0)',
        Students: 120,
        Notes: 'all good',
        Code: '@A1',
      };
      expect(neutralizeSpreadsheetRow(row)).toEqual({
        'School Name': "'=HYPERLINK(0)",
        Students: 120,
        Notes: 'all good',
        Code: "'@A1",
      });
    });

    it('returns an empty object for an empty row', () => {
      expect(neutralizeSpreadsheetRow({})).toEqual({});
    });
  });
});
