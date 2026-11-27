import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  fetchInvoicesForExport,
  fetchPaymentsForExport,
  fetchStudentsForStatements,
  fetchStudentStatement,
} from '@/lib/api/financial';

vi.mock('@/lib/api/financial', () => ({
  fetchInvoicesForExport: vi.fn().mockResolvedValue([]),
  fetchPaymentsForExport: vi.fn().mockResolvedValue([]),
  fetchStudentsForStatements: vi.fn().mockResolvedValue([]),
  fetchStudentStatement: vi.fn().mockResolvedValue({
    invoices: [],
    payments: [],
    summary: { totalInvoiced: 0, totalPaid: 0, totalOutstanding: 0 },
  }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useFinanceExport, useStatementGeneration } from '@/hooks/useFinanceExport';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useFinanceExport', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useFinanceExport(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('showExportDialog');
    expect(result.current).toHaveProperty('setShowExportDialog');
    expect(result.current).toHaveProperty('isExporting');
    expect(result.current).toHaveProperty('exportFormat');
    expect(result.current).toHaveProperty('setExportFormat');
    expect(result.current).toHaveProperty('dateRange');
    expect(result.current).toHaveProperty('setDateRange');
    expect(result.current).toHaveProperty('invoices');
    expect(result.current).toHaveProperty('isLoadingInvoices');
    expect(result.current).toHaveProperty('invoicesError');
    expect(result.current).toHaveProperty('refetchInvoices');
    expect(result.current).toHaveProperty('isLoadingPayments');
    expect(result.current).toHaveProperty('paymentsError');
    expect(result.current).toHaveProperty('refetchPayments');
    expect(result.current).toHaveProperty('handleExport');
  });

  it('showExportDialog defaults to false', () => {
    const { result } = renderHook(() => useFinanceExport(), { wrapper });
    expect(result.current.showExportDialog).toBe(false);
  });

  it('isExporting defaults to false', () => {
    const { result } = renderHook(() => useFinanceExport(), { wrapper });
    expect(result.current.isExporting).toBe(false);
  });

  it('exportFormat defaults to excel', () => {
    const { result } = renderHook(() => useFinanceExport(), { wrapper });
    expect(result.current.exportFormat).toBe('excel');
  });

  it('dateRange defaults to empty strings', () => {
    const { result } = renderHook(() => useFinanceExport(), { wrapper });
    expect(result.current.dateRange.start).toBe('');
    expect(result.current.dateRange.end).toBe('');
  });

  it('handleExport is a function', () => {
    const { result } = renderHook(() => useFinanceExport(), { wrapper });
    expect(typeof result.current.handleExport).toBe('function');
  });

  it('does not create or report a successful artifact when payment data rejects', async () => {
    (fetchInvoicesForExport as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce([
      { invoice_number: 'INV-OUTAGE', total_amount: 1000, amount_paid: 0, status: 'pending' },
    ]);
    (fetchPaymentsForExport as unknown as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      new Error('payments offline'),
    );
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    (toast.error as ReturnType<typeof vi.fn>).mockClear();
    (toast.success as ReturnType<typeof vi.fn>).mockClear();

    const { result } = renderHook(() => useFinanceExport(), { wrapper });
    await waitFor(() => expect(result.current.paymentsError).toBeInstanceOf(Error));
    await act(async () => { await result.current.handleExport(); });

    expect(clickSpy).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Payment data is unavailable'));
    expect(toast.success).not.toHaveBeenCalledWith('Financial report exported successfully');
  });

  it('exposes invoice failure and blocks export instead of treating it as no data', async () => {
    (fetchInvoicesForExport as unknown as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      new Error('invoices offline'),
    );
    (fetchPaymentsForExport as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce([]);
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    (toast.error as ReturnType<typeof vi.fn>).mockClear();
    (toast.success as ReturnType<typeof vi.fn>).mockClear();

    const { result } = renderHook(() => useFinanceExport(), { wrapper });
    await waitFor(() => expect(result.current.invoicesError).toBeInstanceOf(Error));
    await act(async () => { await result.current.handleExport(); });

    expect(clickSpy).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(
      expect.stringContaining('Invoice data is unavailable'),
    );
    expect(toast.error).not.toHaveBeenCalledWith('No data to export');
    expect(toast.success).not.toHaveBeenCalledWith('Financial report exported successfully');
  });

  it('preserves a genuine empty invoice result without inventing an outage', async () => {
    (fetchInvoicesForExport as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce([]);
    (fetchPaymentsForExport as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce([]);

    const { result } = renderHook(() => useFinanceExport(), { wrapper });
    await waitFor(() => expect(result.current.isLoadingInvoices).toBe(false));

    expect(result.current.invoices).toEqual([]);
    expect(result.current.invoicesError).toBeNull();
  });

  it('CSV export maps the flat backend fields (student name, paid amount, term)', async () => {
    // Backend GET /finance/invoices/export returns FLAT rows. Regression guard:
    // the mapper previously read nested students.profiles.full_name / paid_amount
    // and produced N/A names + Total Collected 0.
    (fetchInvoicesForExport as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce([
      {
        invoice_number: 'INV1',
        student_name: 'Ada L',
        admission_number: 'A1',
        student_email: 'ada@example.com',
        term_name: 'Term 1',
        total_amount: 5000,
        amount_paid: 2000,
        balance: 3000,
        status: 'partial',
        issue_date: '2026-02-01',
        due_date: '2026-03-01',
        created_at: '2026-02-01',
      },
    ]);

    let capturedBlob: Blob | undefined;
    vi.spyOn(URL, 'createObjectURL').mockImplementation((obj: Blob | MediaSource) => {
      if (obj instanceof Blob) capturedBlob = obj;
      return 'blob:mock';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const { result } = renderHook(() => useFinanceExport(), { wrapper });
    await waitFor(() => expect(result.current.invoices?.length).toBe(1));

    act(() => result.current.setExportFormat('csv'));
    await act(async () => {
      await result.current.handleExport();
    });

    const csv = await new Promise<string>((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result));
      fr.onerror = reject;
      fr.readAsText(capturedBlob!);
    });
    expect(csv).toContain('Ada L'); // student name survives
    expect(csv).toContain('ada@example.com');
    expect(csv).toContain('Term 1');
    // Paid Amount column reflects amount_paid (2000), not 0; Outstanding = 3000.
    // Currency sits between Student Email and Total Amount: an exported amount
    // with no unit is not a sum of money once the file leaves the UI.
    expect(csv).toContain(
      '"Ada L","A1","ada@example.com","KES","5000","2000","3000"',
    );
  });

  it('CSV export includes typed invoice and payment rows', async () => {
    (fetchInvoicesForExport as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce([
      {
        invoice_number: 'INV-PAY', student_name: 'Amina Kamau', admission_number: 'ADM-9',
        student_email: 'amina@example.com', term_name: 'Term 2', total_amount: 5000,
        amount_paid: 2500, status: 'partial', due_date: '2026-08-01',
      },
    ]);
    (fetchPaymentsForExport as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce([
      {
        id: 'pay-1', payment_reference: 'PAY-001', amount: 2500,
        payment_method: 'mpesa', payment_date: '2026-07-15T09:00:00.000Z',
        status: 'completed', students: {
          first_name: 'Amina', last_name: 'Kamau', admission_number: 'ADM-9',
        },
        invoices: { invoice_number: 'INV-PAY' },
      },
    ]);

    let capturedBlob: Blob | undefined;
    vi.spyOn(URL, 'createObjectURL').mockImplementation((obj: Blob | MediaSource) => {
      if (obj instanceof Blob) capturedBlob = obj;
      return 'blob:csv-payments';
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const { result } = renderHook(() => useFinanceExport(), { wrapper });
    await waitFor(() => expect(result.current.invoices).toHaveLength(1));
    await waitFor(() => expect(fetchPaymentsForExport).toHaveBeenCalled());
    act(() => result.current.setExportFormat('csv'));
    await act(async () => { await result.current.handleExport(); });

    expect(capturedBlob).toBeDefined();
    const csv = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsText(capturedBlob!);
    });
    const rows = csv.trim().split('\n');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toContain('Record Type');
    expect(rows[1]).toContain('Invoice');
    expect(rows[1]).toContain('INV-PAY');
    expect(rows[2]).toContain('Payment');
    expect(rows[2]).toContain('PAY-001');
  });

  it('CSV quotes delimiters and preserves spreadsheet-formula neutralization', async () => {
    (fetchInvoicesForExport as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce([
      {
        invoice_number: 'INV-CSV',
        student_name: 'Kamau, "Amina"\nSenior',
        admission_number: 'ADM-CSV',
        student_email: '=HYPERLINK("https://invalid.example")',
        term_name: 'Term 1',
        total_amount: 5000,
        amount_paid: 1000,
        status: 'partial',
        due_date: '2026-08-01',
      },
    ]);

    let capturedBlob: Blob | undefined;
    vi.spyOn(URL, 'createObjectURL').mockImplementation((obj: Blob | MediaSource) => {
      if (obj instanceof Blob) capturedBlob = obj;
      return 'blob:csv-escaped';
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const { result } = renderHook(() => useFinanceExport(), { wrapper });
    await waitFor(() => expect(result.current.invoices).toHaveLength(1));
    act(() => result.current.setExportFormat('csv'));
    await act(async () => { await result.current.handleExport(); });

    expect(capturedBlob).toBeDefined();
    const csv = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsText(capturedBlob!);
    });
    expect(csv.length).toBeGreaterThan(0);
    expect(csv).toContain('"Record Type","Invoice Number"');
    expect(csv).toContain('"Kamau, ""Amina""\nSenior"');
    expect(csv).toContain('"\'=HYPERLINK(""https://invalid.example"")"');
  });

  it('Excel payment rows map the canonical flat payment wire fields', async () => {
    (fetchInvoicesForExport as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce([
      {
        invoice_number: 'INV1', student_name: 'Ada L', admission_number: 'A1',
        student_email: 'ada@example.com', term_name: 'Term 1', total_amount: 5000,
        amount_paid: 2500, balance: 2500, status: 'partial', due_date: '2026-08-01',
      },
    ]);
    (fetchPaymentsForExport as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce([
      {
        id: 'pay-1', payment_reference: 'PAY-001', amount: 2500,
        payment_method: 'mpesa', payment_date: '2026-07-15T09:00:00.000Z',
        status: 'completed', students: {
          first_name: 'Amina', last_name: 'Kamau', admission_number: 'ADM-9',
        },
        invoices: { invoice_number: 'INV1' },
      },
    ]);

    let capturedBlob: Blob | undefined;
    vi.spyOn(URL, 'createObjectURL').mockImplementation((obj: Blob | MediaSource) => {
      if (obj instanceof Blob) capturedBlob = obj;
      return 'blob:payments';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const { result } = renderHook(() => useFinanceExport(), { wrapper });
    await waitFor(() => expect(result.current.invoices?.length).toBe(1));
    await act(async () => { await result.current.handleExport(); });

    const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = reject;
      reader.readAsArrayBuffer(capturedBlob!);
    });
    const ExcelJS = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const row = workbook.getWorksheet('Payments')?.getRow(2).values as unknown[];

    expect(row[3]).toBe('Amina Kamau');
    expect(row[4]).toBe('ADM-9');
    expect(row[5]).toBe('KES'); // Currency column
    expect(row[7]).toBe('mpesa');
    expect(row[9]).not.toBe('N/A');
  });

  // invoices.currency is `String? @default("KES")`, so a tenant that switched
  // units holds rows in both. The Summary sheet reduced over all of them into
  // one "Total Expected", which is a quantity of no currency at all, and the
  // sheets carried no Currency column to notice it by.
  it('REGRESSION: never sums two denominations into one total', async () => {
    (fetchInvoicesForExport as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce([
      { invoice_number: 'K1', currency: 'KES', total_amount: '100.10', amount_paid: '20.00', balance: '80.10', status: 'pending' },
      { invoice_number: 'N1', currency: 'NGN', total_amount: '900.00', amount_paid: '400.00', balance: '500.00', status: 'pending' },
      // A legacy NULL is KES by the column default, not a third bucket.
      { invoice_number: 'L1', currency: null, total_amount: '50.20', amount_paid: '0.00', balance: '50.20', status: 'pending' },
    ]);

    let capturedBlob: Blob | undefined;
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob: Blob | MediaSource) => {
      capturedBlob = blob as Blob;
      return 'blob:mixed';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const { result } = renderHook(() => useFinanceExport(), { wrapper });
    await waitFor(() => expect(result.current.invoices).toBeDefined());
    await act(async () => {
      await result.current.handleExport();
    });
    await waitFor(() => expect(capturedBlob).toBeDefined());

    const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = reject;
      reader.readAsArrayBuffer(capturedBlob!);
    });
    const ExcelJS = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const summary = workbook.getWorksheet('Summary')!;

    const rows: unknown[][] = [];
    summary.eachRow((row) => rows.push(row.values as unknown[]));
    const expected = rows.filter((r) => r[1] === 'Total Expected');

    // One row per denomination, each holding only its own rows' sum.
    expect(expected).toHaveLength(2);
    expect(expected).toContainEqual([undefined, 'Total Expected', 'KES', '150.30']);
    expect(expected).toContainEqual([undefined, 'Total Expected', 'NGN', '900.00']);
    // The old cross-currency scalar must not appear anywhere.
    expect(rows.some((r) => r[3] === '1050.30')).toBe(false);
  });

  it('excludes draft and terminal invoices from expected and outstanding totals', async () => {
    (fetchInvoicesForExport as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce([
      { invoice_number: 'PENDING', total_amount: '100.00', amount_paid: '20.00', balance: '80.00', status: 'pending' },
      { invoice_number: 'PAID', total_amount: '50.00', amount_paid: '50.00', balance: '0.00', status: 'paid' },
      { invoice_number: 'DRAFT', total_amount: '1000.00', amount_paid: '0.00', balance: '1000.00', status: 'draft' },
      { invoice_number: 'CANCELLED', total_amount: '1000.00', amount_paid: '0.00', balance: '1000.00', status: 'cancelled' },
      { invoice_number: 'REFUNDED', total_amount: '1000.00', amount_paid: '0.00', balance: '1000.00', status: 'refunded' },
    ]);

    let capturedBlob: Blob | undefined;
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob: Blob | MediaSource) => {
      capturedBlob = blob as Blob;
      return 'blob:summary';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const { result } = renderHook(() => useFinanceExport(), { wrapper });
    await waitFor(() => expect(result.current.invoices?.length).toBe(5));
    await act(async () => { await result.current.handleExport(); });

    const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = reject;
      reader.readAsArrayBuffer(capturedBlob!);
    });
    const ExcelJS = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const summary = workbook.getWorksheet('Summary')!;
    const invoiceSheet = workbook.getWorksheet('Invoices')!;
    const invoiceRows = invoiceSheet.getRows(2, 5);

    // Summary is per DENOMINATION now: [Metric, Currency, Value]. One scalar
    // over rows in two currencies is a quantity of neither.
    expect(summary.getRow(2).values).toEqual([undefined, 'Total Invoices', '', 5]);
    expect(summary.getRow(3).values).toEqual([
      undefined,
      'Total Expected',
      'KES',
      '150.00',
    ]);
    expect(summary.getRow(4).values).toEqual([
      undefined,
      'Total Outstanding',
      'KES',
      '80.00',
    ]);
    expect(invoiceRows).toHaveLength(5);
    // Outstanding moved from column 7 to 8 when Currency was inserted at 5.
    expect(invoiceRows?.map((row) => [row.getCell(1).value, row.getCell(8).value])).toEqual([
      ['PENDING', '80.00'],
      ['PAID', '0.00'],
      ['DRAFT', '0.00'],
      ['CANCELLED', '0.00'],
      ['REFUNDED', '0.00'],
    ]);
  });
});

describe('useStatementGeneration', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useStatementGeneration(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('showStatementDialog');
    expect(result.current).toHaveProperty('setShowStatementDialog');
    expect(result.current).toHaveProperty('selectedStudent');
    expect(result.current).toHaveProperty('setSelectedStudent');
    expect(result.current).toHaveProperty('isGeneratingStatement');
    expect(result.current).toHaveProperty('students');
    expect(result.current).toHaveProperty('handleGenerateStatementPDF');
  });

  it('selectedStudent defaults to empty string', () => {
    const { result } = renderHook(() => useStatementGeneration(), { wrapper });
    expect(result.current.selectedStudent).toBe('');
  });

  it('showStatementDialog defaults to false', () => {
    const { result } = renderHook(() => useStatementGeneration(), { wrapper });
    expect(result.current.showStatementDialog).toBe(false);
  });

  it('preserves a successful empty student selector response without inventing an outage', async () => {
    (fetchStudentsForStatements as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce([]);
    const { result } = renderHook(() => useStatementGeneration(), { wrapper });

    await waitFor(() => expect(result.current.isLoadingStudents).toBe(false));

    expect(result.current.students).toEqual([]);
    expect(result.current.studentsError).toBeNull();
  });

  it('exposes and retries a failed statement-student selector read', async () => {
    const callsBeforeTest = (fetchStudentsForStatements as unknown as ReturnType<typeof vi.fn>).mock.calls.length;
    const outage = new Error('student selector unavailable');
    (fetchStudentsForStatements as unknown as ReturnType<typeof vi.fn>)
      .mockRejectedValueOnce(outage)
      .mockResolvedValueOnce([
        { id: 'student-after-retry', full_name: 'Recovered Student', admission_number: 'REC-1' },
      ]);
    const { result } = renderHook(() => useStatementGeneration(), { wrapper });

    await waitFor(() => expect(result.current.studentsError).toBe(outage));
    expect(result.current.students).toBeUndefined();

    await act(async () => { await result.current.refetchStudents(); });

    await waitFor(() => expect(result.current.studentsError).toBeNull());
    expect(result.current.students).toHaveLength(1);
    expect(result.current.students?.[0].id).toBe('student-after-retry');
    expect(fetchStudentsForStatements).toHaveBeenCalledTimes(callsBeforeTest + 2);
  });

  it('exposes and retries a selected student ledger failure without fabricating a statement', async () => {
    (fetchStudentsForStatements as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce([
      { id: 'student-ledger-retry', full_name: 'Ledger Student', admission_number: 'LED-1' },
    ]);
    const outage = new Error('student ledger unavailable');
    (fetchStudentStatement as unknown as ReturnType<typeof vi.fn>)
      .mockRejectedValueOnce(outage)
      .mockResolvedValueOnce({
        invoices: [{ id: 'invoice-after-retry' }],
        payments: [{ id: 'payment-after-retry' }, { id: 'payment-after-retry-2' }],
        summary: { totalInvoiced: 1200, totalPaid: 400, totalOutstanding: 800 },
      });
    const { result } = renderHook(() => useStatementGeneration(), { wrapper });
    await waitFor(() => expect(result.current.students).toHaveLength(1));
    act(() => result.current.setSelectedStudent('student-ledger-retry'));

    await waitFor(() => expect(result.current.statementError).toBe(outage));
    expect(result.current.statementData).toBeUndefined();

    await act(async () => { await result.current.refetchStatement(); });

    await waitFor(() => expect(result.current.statementError).toBeNull());
    expect(result.current.statementData?.invoices).toHaveLength(1);
    expect(result.current.statementData?.invoices[0]).toEqual({ id: 'invoice-after-retry' });
    expect(result.current.statementData?.payments).toHaveLength(2);
    expect(result.current.statementData?.summary).toEqual({
      totalInvoiced: 1200, totalPaid: 400, totalOutstanding: 800,
    });
    expect(fetchStudentStatement).toHaveBeenCalledTimes(2);
  });

  it('opens the live statement URL before revoking it and preserves the HTML download', async () => {
    (fetchStudentsForStatements as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce([
      { id: 'student-print', full_name: 'Print Student', admission_number: 'ADM-PRINT' },
    ]);
    (fetchStudentStatement as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      invoices: [{ id: 'invoice-print', invoice_number: 'INV-PRINT', total_amount: 750 }],
      payments: [{ id: 'payment-print', invoice_id: 'invoice-print', amount: 250 }],
      summary: { totalInvoiced: 750, totalPaid: 250, totalOutstanding: 500 },
    });
    const events: string[] = [];
    let statementBlob: Blob | undefined;
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob: Blob | MediaSource) => {
      events.push('create');
      statementBlob = blob as Blob;
      return 'blob:statement-print';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation((url: string) => {
      events.push(`revoke:${url}`);
    });
    const downloads: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      events.push('download');
      downloads.push(`${this.download}|${this.href}`);
    });
    const printWindow = {
      onload: null as null | (() => void),
      print: vi.fn(() => events.push('print')),
    };
    vi.spyOn(window, 'open').mockImplementation((url?: string | URL, target?: string) => {
      events.push(`open:${String(url)}:${target}`);
      return printWindow as unknown as Window;
    });

    const { result } = renderHook(() => useStatementGeneration(), { wrapper });
    await waitFor(() => expect(result.current.students).toHaveLength(1));
    act(() => result.current.setSelectedStudent('student-print'));
    await waitFor(() => expect(result.current.statementData?.payments).toHaveLength(1));

    await act(async () => result.current.handleGenerateStatementPDF());

    expect(statementBlob?.type).toBe('text/html');
    expect(statementBlob?.size).toBeGreaterThan(100);
    expect(downloads).toHaveLength(1);
    expect(downloads[0]).toContain('statement_ADM-PRINT_');
    expect(downloads[0]).toContain('|blob:statement-print');
    expect(events).toEqual([
      'create',
      'download',
      'open:blob:statement-print:_blank',
    ]);
    expect(printWindow.print).not.toHaveBeenCalled();
    expect(document.querySelector('a[download^="statement_ADM-PRINT_"]')).toBeNull();

    printWindow.onload?.();

    expect(printWindow.print).toHaveBeenCalledTimes(1);
    expect(events).toEqual([
      'create',
      'download',
      'open:blob:statement-print:_blank',
      'print',
      'revoke:blob:statement-print',
    ]);
  });

  it('preserves the download and revokes the URL when the print popup is blocked', async () => {
    (fetchStudentsForStatements as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce([
      { id: 'student-download', full_name: 'Download Student', admission_number: 'ADM-DOWNLOAD' },
    ]);
    (fetchStudentStatement as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      invoices: [], payments: [],
      summary: { totalInvoiced: 0, totalPaid: 0, totalOutstanding: 0 },
    });
    const events: string[] = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      events.push('create');
      return 'blob:statement-download';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation((url: string) => {
      events.push(`revoke:${url}`);
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
      events.push('download');
    });
    vi.spyOn(window, 'open').mockImplementation((url?: string | URL, target?: string) => {
      events.push(`open:${String(url)}:${target}`);
      return null;
    });

    const { result } = renderHook(() => useStatementGeneration(), { wrapper });
    await waitFor(() => expect(result.current.students).toHaveLength(1));
    act(() => result.current.setSelectedStudent('student-download'));
    await waitFor(() => expect(result.current.statementData?.summary.totalOutstanding).toBe(0));

    await act(async () => result.current.handleGenerateStatementPDF());

    expect(events).toEqual([
      'create',
      'download',
      'open:blob:statement-download:_blank',
      'revoke:blob:statement-download',
    ]);
  });
});
