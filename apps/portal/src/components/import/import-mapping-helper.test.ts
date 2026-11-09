import { describe, it, expect } from 'vitest';
import { detectImportMapping, mapValidImportRows, normalizeImportHeader, skippedCanonicalOptionalFields } from './import-mapping-helper';

const required = ['first_name', 'admission_number'];
const optional = ['middle_name', 'guardian_phone'];
const aliases = { first_name: ['Given Name', 'Forename'], guardian_phone: ['Parent Phone'] };

describe('import header mapping', () => {
  it('normalises headers to snake_case so casing and punctuation do not block a match', () => {
    expect(normalizeImportHeader('Admission Number')).toBe('admission_number');
    expect(normalizeImportHeader('  Given-Name ')).toBe('given_name');
  });

  it('maps canonical and aliased headers onto fields and keeps the first header per field', () => {
    const mapping = detectImportMapping(
      ['Admission Number', 'Forename', 'Given Name', 'Parent Phone', 'Notes'],
      required,
      optional,
      aliases,
    );
    expect(mapping).toEqual({
      admission_number: 'Admission Number',
      first_name: 'Forename',
      guardian_phone: 'Parent Phone',
    });
  });

  it('reports optional canonical columns that were present but not mapped', () => {
    const headers = ['Admission Number', 'middle_name'];
    const mapped = { admission_number: 'Admission Number' };
    expect(skippedCanonicalOptionalFields(headers, optional, mapped)).toEqual(['middle_name']);
    const fullyMapped = { ...mapped, middle_name: 'middle_name' };
    expect(skippedCanonicalOptionalFields(headers, optional, fullyMapped)).toEqual([]);
  });
});

describe('mapValidImportRows', () => {
  it('maps each row onto its fields, numbers it from the sheet, and drops rows flagged invalid', () => {
    const rows = [
      { 'Admission Number': 'ADM-1', Forename: 'Ann' },
      { 'Admission Number': 'ADM-2', Forename: 'Ben' },
    ];
    const mapped = mapValidImportRows(
      rows,
      { admission_number: 'Admission Number', first_name: 'Forename' },
      new Set([3]),
    );
    expect(mapped).toEqual([
      { _rowNumber: 2, admission_number: 'ADM-1', first_name: 'Ann' },
    ]);
  });
});
