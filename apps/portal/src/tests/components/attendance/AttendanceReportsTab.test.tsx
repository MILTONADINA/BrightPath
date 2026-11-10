import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const exportToExcelMock = vi.fn().mockResolvedValue(undefined);
const toastSuccess = vi.fn();
const toastError = vi.fn();
vi.mock('@/lib/excel-utils', () => ({ exportToExcel: (...args: unknown[]) => exportToExcelMock(...args) }));
vi.mock('sonner', () => ({ toast: { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

let classStatsData: unknown = null;
vi.mock('@/hooks/useAttendanceStats', () => ({
  useClassAttendanceStats: () => ({ data: classStatsData, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useStudentAttendanceStats: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useEnrollments', () => ({
  useClassEnrollments: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange }: any) => <div data-testid="select" data-onchange={(globalThis as any).__captureSelect = onValueChange}>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children }: any) => <div>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

import { AttendanceReportsTab } from '@/components/attendance/AttendanceReportsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

import { act } from 'react';
vi.mock('@/lib/release/clientRowExport', () => ({ CLIENT_ROW_EXPORT_ADMITTED: true }));

describe('AttendanceReportsTab', () => {
  it('renders AttendanceReportsTab without crashing', () => {
    classStatsData = null;
    const { container } = wrap(<AttendanceReportsTab />);
    expect(container).toBeTruthy();
  });

  it('disables Export to Excel when no class is selected (no silent no-op)', () => {
    classStatsData = null;
    wrap(<AttendanceReportsTab />);
    const btn = screen.getByText('Export to Excel').closest('button') as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });

  it('exports the class summary to Excel when a class is selected', async () => {
    exportToExcelMock.mockClear();
    toastSuccess.mockClear();
    classStatsData = { present: 80, absent: 15, late: 5, excused: 0, total: 100, attendanceRate: 80 };
    wrap(<AttendanceReportsTab />);

    // Drive the internal selectedClass state via the captured Select onValueChange
    await act(async () => {
      (globalThis as any).__captureSelect?.('class-1');
    });

    const btn = screen.getByText('Export to Excel').closest('button') as HTMLButtonElement;
    expect(btn.disabled).toBe(false);
    fireEvent.click(btn);

    await waitFor(() => expect(exportToExcelMock).toHaveBeenCalledTimes(1));
    const rows = exportToExcelMock.mock.calls[0][0];
    expect(rows[0]['Total Records']).toBe(100);
    expect(rows[0]['Attendance Rate (%)']).toBe(80);
    expect(rows[0]).not.toHaveProperty('Start Date');
    expect(rows[0]).not.toHaveProperty('End Date');
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
  });

  it('does not advertise date controls that cannot scope the statistics query', () => {
    classStatsData = null;
    wrap(<AttendanceReportsTab />);
    expect(screen.queryByText('Start Date')).toBeNull();
    expect(screen.queryByText('End Date')).toBeNull();
  });
});
