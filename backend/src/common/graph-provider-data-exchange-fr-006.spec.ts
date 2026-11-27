import { ErrorCode } from './errors/error-codes';
import {
  EXPORT_ROW_CEILING,
  declareExportCompleteness,
  deriveExportColumns,
  neutralizeExportCell,
} from './graph-provider-data-exchange-policy-helper';

const allowlistByPurpose = { audit: ['name', 'grade'], none: [] };

describe('BP-BLUEPRINT-0458-001 FR-006 export content derives from purpose and declares partial', () => {
  it('derives the default columns from the purpose allowlist', () => {
    const v = deriveExportColumns({
      purpose: 'audit',
      allowlistByPurpose,
      requestedColumns: [],
    });
    expect(v).toEqual({ allowed: true, value: ['name', 'grade'] });
  });

  it('refuses columns outside the allowlist', () => {
    const v = deriveExportColumns({
      purpose: 'audit',
      allowlistByPurpose,
      requestedColumns: ['name', 'medical'],
    });
    expect(v).toMatchObject({
      allowed: false,
      code: ErrorCode.EXPORT_PURPOSE_NOT_AUTHORIZED,
    });
  });

  it('refuses an unknown or empty-allowlist purpose', () => {
    expect(
      deriveExportColumns({
        purpose: 'x',
        allowlistByPurpose,
        requestedColumns: [],
      }).allowed,
    ).toBe(false);
    expect(
      deriveExportColumns({
        purpose: 'none',
        allowlistByPurpose,
        requestedColumns: [],
      }).allowed,
    ).toBe(false);
  });

  it('declares a complete export when under the ceiling', () => {
    expect(
      declareExportCompleteness({ rowCount: 1500, totalAvailable: 1500 }),
    ).toEqual({ rowCount: 1500, isPartial: false });
  });

  it('declares EXPORT_PARTIAL at the ceiling instead of erroring', () => {
    const c = declareExportCompleteness({
      rowCount: EXPORT_ROW_CEILING,
      totalAvailable: null,
    });
    expect(c).toMatchObject({
      isPartial: true,
      partialReason: 'row_ceiling',
      code: ErrorCode.EXPORT_PARTIAL,
    });
  });

  it('declares partial when more rows exist than were emitted', () => {
    expect(
      declareExportCompleteness({
        rowCount: 100,
        totalAvailable: 101,
        ceiling: 1000,
      }).isPartial,
    ).toBe(true);
  });

  it('declares partial when refused records were left out', () => {
    expect(
      declareExportCompleteness({
        rowCount: 10,
        totalAvailable: 10,
        refusedRecords: 2,
      }),
    ).toMatchObject({ isPartial: true, partialReason: 'mapping_gap' });
  });

  it('neutralizes formulas, newlines and quotes', () => {
    expect(neutralizeExportCell('=SUM(A1)')).toBe(`"'=SUM(A1)"`);
    expect(neutralizeExportCell('@cmd')).toBe(`"'@cmd"`);
    expect(neutralizeExportCell('a\r\nb')).toBe('"a b"');
    expect(neutralizeExportCell('say "hi"')).toBe('"say ""hi"""');
    expect(neutralizeExportCell(null)).toBe('""');
    expect(neutralizeExportCell(-5)).toBe('"-5"');
  });
});
