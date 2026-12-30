import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { AlumniDirectorySearchQueryDto } from '../alumni/dto/alumni-directory-mentorship.dto';
import { canonicalAuditValue } from '../audit/integrity/audit-fact-canonical.helper';
import { csvCell } from '../export/cohort-export-snapshot.helper';
import { ErrorCode } from './errors/error-codes';
import { neutralizeExportCell } from './graph-provider-data-exchange-policy-helper';
import { displayText, scalarText } from './scalar-text.helper';

describe('scalarText', () => {
  it('renders scalars exactly as String() does', () => {
    for (const v of ['a b', '', 0, -1.5, 1e21, NaN, true, false, 10n]) {
      expect(scalarText(v)).toBe(String(v));
    }
  });

  it('gives the fallback for null, undefined and non-scalars', () => {
    for (const v of [
      null,
      undefined,
      {},
      { a: 1 },
      ['x'],
      Symbol('s'),
      () => 1,
    ]) {
      expect(scalarText(v)).toBe('');
      expect(scalarText(v, 'unknown')).toBe('unknown');
    }
  });
});

describe('displayText', () => {
  it('keeps String() semantics for scalars, arrays, Dates and Decimals', () => {
    const date = new Date('2026-11-27T10:00:00Z');
    const decimal = new Prisma.Decimal('12.50');
    for (const v of ['x', 3, true, 7n, [1, null, 'b', [2, 3]], date, decimal]) {
      expect(displayText(v)).toBe(String(v));
    }
    expect(displayText(null)).toBe('');
    expect(displayText(undefined)).toBe('');
  });

  it('renders a plain object as JSON instead of [object Object]', () => {
    expect(displayText({ a: 1, b: ['x'] })).toBe('{"a":1,"b":["x"]}');
    expect(displayText(Object.create(null))).toBe('{}');
  });
});

describe('export cells of JSON-column values', () => {
  it('a plain-object cell carries its JSON, not [object Object]', () => {
    expect(neutralizeExportCell({ grade: 'A' })).toBe('"{""grade"":""A""}"');
    expect(csvCell({ grade: 'A' })).toBe('"{""grade"":""A""}"');
  });

  it('scalar cells are unchanged', () => {
    expect(neutralizeExportCell(42)).toBe('"42"');
    expect(csvCell(42)).toBe('"42"');
    expect(neutralizeExportCell('=1+1')).toBe(`"'=1+1"`);
  });
});

describe('canonicalAuditValue', () => {
  it('keeps the canonical text of strings and booleans', () => {
    expect(canonicalAuditValue('approve')).toBe('approve');
    expect(canonicalAuditValue(false)).toBe('false');
  });

  it('refuses an object instead of colliding every object on one hash input', () => {
    for (const v of [{ a: 1 }, { b: 2 }]) {
      expect(() => canonicalAuditValue(v)).toThrow(
        expect.objectContaining({
          code: ErrorCode.AUDIT_FACT_PAYLOAD_REJECTED,
        }),
      );
    }
  });
});

describe('alumni directory list filters', () => {
  const errorsFor = (query: Record<string, unknown>) =>
    validateSync(plainToInstance(AlumniDirectorySearchQueryDto, query)).map(
      (e) => e.property,
    );

  it('splits comma text and trims, as before', () => {
    const dto = plainToInstance(AlumniDirectorySearchQueryDto, {
      programme: ' Law , ,Medicine',
      industry: ['  Mining '],
    });
    expect(dto.programme).toEqual(['Law', 'Medicine']);
    expect(dto.industry).toEqual(['Mining']);
    expect(errorsFor({ programme: 'Law,Medicine' })).toEqual([]);
  });

  it('rejects a nested-object value instead of filtering by "[object Object]"', () => {
    expect(errorsFor({ programme: { a: 'Law' } })).toEqual(['programme']);
    expect(errorsFor({ programme: [{ a: 'Law' }] })).toEqual(['programme']);
  });
});
