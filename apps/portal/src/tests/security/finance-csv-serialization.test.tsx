import React from 'react';
import Papa from 'papaparse';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useBillingExport } from '@/hooks/useBillingExport';
import { useExport } from '@/hooks/useExport';
import { buildPaymentCsv } from '@/lib/analytics/exportReports';
import { exportToCSV } from '@/lib/api/reports';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }),
}));
vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn() } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn() } }));
vi.mock('@/lib/api/analytics', () => ({}));
vi.mock('@/lib/api/financial', () => ({ fetchPaymentAnalytics: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const probes = [
  ['LF record', 'receipt\nsecond', 'receipt\nsecond'],
  ['CR record', 'bank\rsecond', 'bank\rsecond'],
  ['CRLF record', 'receipt\r\nsecond', 'receipt\r\nsecond'],
  ['comma column', 'receipt,second', 'receipt,second'],
  ['embedded quote', 'receipt"second', 'receipt"second'],
  ['quoted comma', 'receipt,"second"', 'receipt,"second"'],
  ['leading LF', '\n=1+1', "'\n=1+1"],
  ['leading CR', '\r=1+1', "'\r=1+1"],
  ['leading TAB', '\tplain', "'\tplain"],
  ['hidden operator', '  =1+1', "'  =1+1"],
  ['Unicode whitespace', '\u00a0@SUM(A1)', "'\u00a0@SUM(A1)"],
  ['plus operator', '+1+1', "'+1+1"],
  ['minus operator', '-1+1', "'-1+1"],
  ['at operator', '@SUM(A1)', "'@SUM(A1)"],
  ['ordinary text', 'receipt-123', 'receipt-123'],
] as const;

let downloaded: Blob[];

beforeEach(() => {
  downloaded = [];
  vi.stubEnv('VITE_FF_COHORT_EXPORTS', 'false');
  URL.createObjectURL = vi.fn((blob: Blob) => {
    downloaded.push(blob);
    return 'blob:finance-csv-test';
  });
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

async function downloadedCsv(): Promise<string> {
  expect(downloaded).toHaveLength(1);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(downloaded[0]);
  });
}

function parseCsv(csv: string): string[][] {
  const parsed = Papa.parse<string[]>(csv, { delimiter: ',' });
  expect(parsed.errors).toEqual([]);
  expect(parsed.data).toHaveLength(2);
  return parsed.data;
}

function expectLiteral(csv: string, safe: string, columns: number, index: number) {
  // Explicit quoting matters for CR even when a parser selects LF separators.
  if (/[",\r\n]/.test(safe)) {
    expect(csv).toContain(`"${safe.replace(/"/g, '""')}"`);
  }
  const rows = parseCsv(csv);
  expect(rows[0]).toHaveLength(columns);
  expect(rows[1]).toHaveLength(columns);
  expect(rows[1][index]).toBe(safe);
  return rows;
}

const payment = {
  payment_reference: 'receipt-123',
  subscription_invoice_id: 'invoice-123',
  created_at: '2026-12-01T12:00:00Z',
  amount: '9007199254740993.01',
  payment_method: 'bank',
  status: 'paid',
};

describe('SEC-013 billing CSV cells', () => {
  it.each(probes)('payment reference: %s', async (_label, payload, safe) => {
    const { result } = renderHook(() => useBillingExport(), { wrapper });
    await result.current.exportPayments.mutateAsync([{ ...payment, payment_reference: payload }]);
    const rows = expectLiteral(await downloadedCsv(), safe, 8, 0);
    expect(rows[1][3]).toBe(payment.amount);
  });

  it.each(probes)('invoice identifier: %s', async (_label, payload, safe) => {
    const { result } = renderHook(() => useBillingExport(), { wrapper });
    await result.current.exportInvoices.mutateAsync([
      { invoice_number: payload, total_amount: payment.amount, status: 'paid' },
    ]);
    const rows = expectLiteral(await downloadedCsv(), safe, 12, 0);
    expect(rows[1][8]).toBe(payment.amount);
    expect(rows[1][10]).toBe('0.00');
  });

  it.each(probes)('history event and description: %s', async (_label, payload, safe) => {
    const { result } = renderHook(() => useBillingExport(), { wrapper });
    await result.current.exportBillingHistory.mutateAsync([
      {
        created_at: payment.created_at,
        event_type: payload,
        entity_type: 'invoice',
        description: payload,
      },
    ]);
    const csv = await downloadedCsv();
    const rows = expectLiteral(csv, safe, 4, 1);
    expect(rows[1][3]).toBe(safe);
  });

  it('retains exact monthly revenue and fixed columns', async () => {
    const { result } = renderHook(() => useBillingExport(), { wrapper });
    await result.current.exportRevenueReport.mutateAsync({
      invoices: [{ created_at: payment.created_at, total_amount: payment.amount, status: 'paid' }],
      startDate: '2026-12-01',
      endDate: '2026-12-31',
    });
    expect(parseCsv(await downloadedCsv())[1]).toEqual([
      '2026-12',
      payment.amount,
      payment.amount,
      '0.00',
      '1',
    ]);
  });
});

describe('SEC-013 payment analytics CSV cells', () => {
  it.each(probes)('payment method: %s', (_label, payload, safe) => {
    const csv = buildPaymentCsv({
      currency: 'KES',
      total_collected: payment.amount,
      total_pending: '0.00',
      total_overdue: '0.00',
      collection_rate: 100,
      avg_payment_time_days: 0,
      payment_method_breakdown: [{ method: payload, amount: payment.amount, count: 1 }],
    });
    const rows = expectLiteral(csv, safe, 4, 0);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(rows[1][2]).toBe(payment.amount);
  });
});

describe.each(['reports API', 'export hook'] as const)('SEC-013 flag-off %s CSV cells', (path) => {
  async function exportRows(data: Record<string, unknown>[]) {
    if (path === 'reports API') {
      await exportToCSV(data, 'finance-report.csv');
    } else {
      const { result } = renderHook(() => useExport());
      await result.current.exportToCSV(data, 'finance-report');
    }
    return downloadedCsv();
  }

  it.each(probes)('value: %s', async (_label, payload, safe) => {
    const csv = await exportRows([{ reference: payload, amount: payment.amount }]);
    const rows = expectLiteral(csv, safe, 2, 0);
    expect(rows[1][1]).toBe(payment.amount);
  });

  it.each(probes)('header: %s', async (_label, payload, safe) => {
    const csv = await exportRows([{ [payload]: 'receipt-123', amount: payment.amount }]);
    const rows = parseCsv(csv);
    expect(rows[0]).toEqual([safe, 'amount']);
    expect(rows[1]).toEqual(['receipt-123', payment.amount]);
  });

  it('preserves null, numeric and boolean cell conventions', async () => {
    const csv = await exportRows([{ empty: null, missing: undefined, count: -3, paid: true }]);
    expect(parseCsv(csv)[1]).toEqual(['', '', '-3', 'true']);
  });
});
