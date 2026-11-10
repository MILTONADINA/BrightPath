import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const testState = vi.hoisted(() => ({
  tenantConfigLoading: true,
  exportToExcel: vi.fn(),
}));

vi.mock('@tanstack/react-query', () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) =>
    queryKey[0] === 'financial-report-terms'
      ? {
          data: [{ id: 'term-1', name: 'Term 1' }],
          isLoading: false,
          isSuccess: true,
          error: null,
          refetch: vi.fn(),
        }
      : {
          data: {
            totalExpected: '100.00',
            totalCollected: '0.00',
            totalOutstanding: '100.00',
            collectionRate: 0,
            pendingCount: 1,
            overdueCount: 0,
            currency: 'USD',
            mixedCurrency: false,
            invoices: [
              {
                student_name: 'Ada Obi',
                admission_number: 'A-1',
                invoice_number: 'INV-1',
                total_amount: '100.00',
                amount_paid: '0.00',
                status: 'pending',
                due_date: '2026-08-21',
              },
            ],
          },
          isLoading: false,
          isSuccess: true,
          error: null,
          refetch: vi.fn(),
        },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { tenant_id: 'tenant-1', school_id: 'school-1' } }),
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({
    locale: { timezone: 'Pacific/Kiritimati' },
    isLoading: testState.tenantConfigLoading,
  }),
}));

vi.mock('@/lib/excel-utils', () => ({
  exportToExcel: (...args: unknown[]) => testState.exportToExcel(...args),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: { children: React.ReactNode }) => <label>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({
    children,
    value,
    onValueChange,
    disabled,
  }: {
    children: React.ReactNode;
    value: string;
    onValueChange: (value: string) => void;
    disabled?: boolean;
  }) => (
    <select
      aria-label={
        value === 'summary' || value === 'overdue' ? 'Report Type' : 'Academic Year / Term'
      }
      disabled={disabled}
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
    >
      {children}
    </select>
  ),
  SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectItem: ({ children, value }: { children: React.ReactNode; value: string }) => (
    <option value={value}>{children}</option>
  ),
  SelectTrigger: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectValue: () => null,
}));

vi.mock('@/components/reports/ReportDatasetState', () => ({
  ReportDatasetState: () => null,
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { FinancialReportCard } from '@/components/reports/FinancialReportCard';
vi.mock('@/lib/release/clientRowExport', () => ({ CLIENT_ROW_EXPORT_ADMITTED: true }));

describe('FinancialReportCard tenant calendar export', () => {
  afterEach(() => {
    vi.useRealTimers();
    testState.tenantConfigLoading = true;
    testState.exportToExcel.mockReset();
  });

  it('blocks export until timezone authority loads, then filters overdue by the tenant day', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T12:30:00.000Z'));
    const view = render(<FinancialReportCard />);

    fireEvent.change(screen.getByLabelText('Academic Year / Term'), {
      target: { value: 'term-1' },
    });
    fireEvent.change(screen.getByLabelText('Report Type'), {
      target: { value: 'overdue' },
    });
    expect(screen.getByRole('button', { name: /Export Report/ })).toBeDisabled();

    testState.tenantConfigLoading = false;
    view.rerender(<FinancialReportCard />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Export Report/ }));
    });

    expect(testState.exportToExcel).toHaveBeenCalledTimes(1);
    expect(testState.exportToExcel.mock.calls[0][0]).toEqual([
      expect.objectContaining({ 'Invoice No.': 'INV-1', Status: 'pending' }),
    ]);
  });
});
