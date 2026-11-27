/**
 * FR-006 (BP-BLUEPRINT-0458-001, INV-TRUTH-004, INV-TRUTH-016): a legacy
 * export carries only the purpose's allowlisted columns, pages to
 * completeness, declares a ceiling-stopped result as partial (EXPORT_PARTIAL
 * metadata, never an error, never a silent short file) and neutralizes every
 * formula-leading CSV cell.
 */
import { ErrorCode } from './errors/error-codes';
import {
  applyCompletenessHeaders,
  fetchPagesWithCompleteness,
  projectExportColumns,
  requireExportLifecycle,
  toLifecycleCsv,
} from '../export/export-lifecycle.helper';

function pager(total: number) {
  return jest.fn(async (from: number, to: number) => ({
    data: Array.from(
      { length: Math.max(0, Math.min(to, total - 1) - from + 1) },
      (_, i) => ({ n: from + i }),
    ),
    error: null,
  }));
}

describe('BP-BLUEPRINT-0458-001 FR-006 legacy export content and completeness', () => {
  it('declares a ceiling-stopped result partial instead of erroring', async () => {
    const run = pager(25);
    const out = await fetchPagesWithCompleteness(run, 10, 20);
    expect(out.error).toBeNull();
    expect(out.data).toHaveLength(20);
    expect(out.completeness).toMatchObject({
      isPartial: true,
      rowCount: 20,
      code: ErrorCode.EXPORT_PARTIAL,
    });
  });

  it('a register of exactly the ceiling is complete', async () => {
    const out = await fetchPagesWithCompleteness(pager(20), 10, 20);
    expect(out.completeness.isPartial).toBe(false);
    expect(out.completeness.rowCount).toBe(20);
  });

  it('pages short registers to completeness', async () => {
    const out = await fetchPagesWithCompleteness(pager(7), 10, 20);
    expect(out.data).toHaveLength(7);
    expect(out.completeness.isPartial).toBe(false);
  });

  it('puts EXPORT_PARTIAL in the response metadata', () => {
    const headers: Record<string, string> = {};
    applyCompletenessHeaders(
      {
        setHeader: (k: string, v: string) => ((headers[k] = v), undefined),
      } as any,
      {
        rowCount: 20,
        isPartial: true,
        partialReason: 'row_ceiling',
        code: ErrorCode.EXPORT_PARTIAL,
      },
    );
    expect(headers).toMatchObject({
      'X-Export-Completeness': 'PARTIAL',
      'X-Export-Row-Count': '20',
      'X-Export-Code': ErrorCode.EXPORT_PARTIAL,
      'X-Export-Partial-Reason': 'row_ceiling',
    });
  });

  it('keeps only allowlisted columns', () => {
    expect(projectExportColumns([{ a: 1, secret: 'x' }], ['a'])).toEqual([
      { a: 1 },
    ]);
  });

  it('neutralizes formula-leading cells and embedded newlines in CSV', () => {
    const csv = toLifecycleCsv(
      [{ name: '=HYPERLINK("http://evil")', note: 'line1\nline2' }],
      ['name', 'note'],
    );
    const [, row] = csv.split('\r\n');
    expect(row.startsWith(`"'=HYPERLINK`)).toBe(true);
    expect(row).toContain('"line1 line2"');
  });

  it('fails closed when a handler is reached without the lifecycle grant', () => {
    expect(() => requireExportLifecycle({}, 'students')).toThrow(
      expect.objectContaining({ code: ErrorCode.EXPORT_CAPABILITY_REQUIRED }),
    );
  });
});
