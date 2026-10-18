import {
  buildFinanceReportWorkbook,
  exportRowCurrency,
} from './finance-report-workbook.helper';

/**
 * GET /finance/reports/export wrote every amount into ONE bare "Amount" column
 * with no unit, while filtering by DATE only — no currency predicate anywhere
 * on the path. `invoices.currency`/`payments.currency` are per-row VARCHAR(3)
 * columns, so a tenant billing in more than one currency got a single sheet
 * mixing denominations. Summing that column — the whole reason to export to
 * Excel — added KES to UGX.
 */
describe('buildFinanceReportWorkbook', () => {
  const header = (
    sheet: string,
    wb: ReturnType<typeof buildFinanceReportWorkbook>,
  ) => (wb.getWorksheet(sheet)!.columns ?? []).map((c) => c.header);

  const cells = (
    sheet: string,
    wb: ReturnType<typeof buildFinanceReportWorkbook>,
  ) => {
    const rows: Record<string, unknown>[] = [];
    wb.getWorksheet(sheet)!.eachRow((row, n) => {
      if (n === 1) return; // header
      const keys = (wb.getWorksheet(sheet)!.columns ?? []).map(
        (c) => c.key as string,
      );
      const out: Record<string, unknown> = {};
      keys.forEach((k, i) => {
        out[k] = row.getCell(i + 1).value;
      });
      rows.push(out);
    });
    return rows;
  };

  it('REGRESSION: names the unit of every invoice and payment row', () => {
    const wb = buildFinanceReportWorkbook(
      [
        {
          invoice_number: 'INV-1',
          total_amount: '1000.00',
          currency: 'KES',
          status: 'paid',
        },
        {
          invoice_number: 'INV-2',
          total_amount: '250000',
          currency: 'UGX',
          status: 'pending',
        },
      ],
      [
        {
          payment_reference: 'PAY-1',
          amount: '500.00',
          currency: 'NGN',
          payment_method: 'card',
          status: 'completed',
        },
      ],
    );

    expect(header('Invoices', wb)).toContain('Currency');
    expect(header('Payments', wb)).toContain('Currency');

    const invoices = cells('Invoices', wb);
    expect(invoices.map((r) => r.currency)).toEqual(['KES', 'UGX']);
    // The amount stays NUMERIC so the sheet is still summable — per currency.
    expect(invoices.map((r) => r.amount)).toEqual([1000, 250000]);

    expect(cells('Payments', wb)[0].currency).toBe('NGN');
  });

  it('treats a stored NULL as the legacy KES row it is', () => {
    const wb = buildFinanceReportWorkbook(
      [{ invoice_number: 'INV-1', total_amount: 1, currency: null }],
      [],
    );
    expect(cells('Invoices', wb)[0].currency).toBe('KES');
  });

  it('still neutralizes formula injection in text cells (CWE-1236)', () => {
    const wb = buildFinanceReportWorkbook(
      [
        {
          invoice_number: '=cmd|calc!A1',
          total_amount: 1,
          currency: 'KES',
          students: { profiles: { full_name: '+SUM(A1)' } },
        },
      ],
      [
        {
          payment_reference: '-1+1',
          amount: 1,
          currency: 'KES',
          payment_method: '@x',
        },
      ],
    );
    const inv = cells('Invoices', wb)[0];
    expect(String(inv.number).startsWith('=')).toBe(false);
    expect(String(inv.student).startsWith('+')).toBe(false);
    const pay = cells('Payments', wb)[0];
    expect(String(pay.ref).startsWith('-')).toBe(false);
    expect(String(pay.method).startsWith('@')).toBe(false);
  });

  it('fails closed rather than fabricating zero for unusable or unsafe money', () => {
    for (const total_amount of ['not-a-number', '90071992547409.92', null]) {
      expect(() =>
        buildFinanceReportWorkbook(
          [{ invoice_number: 'INV-1', total_amount, currency: 'KES' }],
          [],
        ),
      ).toThrow(/malformed or unsafe stored money/i);
    }
  });

  it('renders a student with no profile as N/A', () => {
    const wb = buildFinanceReportWorkbook(
      [
        {
          invoice_number: 'INV-1',
          total_amount: 1,
          currency: 'KES',
          students: null,
        },
      ],
      [],
    );
    expect(cells('Invoices', wb)[0].student).toBe('N/A');
  });
});

describe('exportRowCurrency', () => {
  it('normalises a real code and fails closed for invalid stored units', () => {
    expect(exportRowCurrency('ugx')).toBe('UGX');
    expect(exportRowCurrency(' kes ')).toBe('KES');
    // A stored NULL is a documented legacy KES row; garbage must never be
    // silently relabelled as KES in a financial export.
    expect(exportRowCurrency(null)).toBe('KES');
    expect(exportRowCurrency(undefined)).toBe('KES');
    expect(() => exportRowCurrency('XYZ')).toThrow(
      /unsupported stored currency/i,
    );
    expect(() => exportRowCurrency('SHILLINGS')).toThrow(
      /unsupported stored currency/i,
    );
    expect(() => exportRowCurrency(12 as unknown as string)).toThrow(
      /unsupported stored currency/i,
    );
  });
});
