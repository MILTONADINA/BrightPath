import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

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
    tenantId: 't1',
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
});
