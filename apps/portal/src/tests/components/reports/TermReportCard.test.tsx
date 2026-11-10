import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const { mockRefetch, mockUseStudentReport } = vi.hoisted(() => ({
  mockRefetch: vi.fn(),
  mockUseStudentReport: vi.fn(),
}));

vi.mock('@/hooks/useStudentReport', () => ({ useStudentReport: mockUseStudentReport }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message, retry }: any) => (
    <div>
      <div>{title}</div>
      <div>{message}</div>
      <button onClick={retry}>Retry report</button>
    </div>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

import { TermReportCard } from '@/components/reports/TermReportCard';
vi.mock('@/lib/release/clientRowExport', () => ({ CLIENT_ROW_EXPORT_ADMITTED: true }));

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TermReportCard', () => {
  it('shows loading placeholders without report actions', () => {
    mockUseStudentReport.mockReturnValue({ data: null, isLoading: true, error: null, refetch: mockRefetch });
    const { getAllByTestId, queryByText } = wrap(<TermReportCard studentId="student-loading" termId="term-loading" />);
    expect(getAllByTestId('skeleton')).toHaveLength(5);
    expect(queryByText('Print')).toBeNull();
    expect(queryByText('Download')).toBeNull();
  });

  it('renders a retryable error and no export actions when required data fails', () => {
    mockUseStudentReport.mockReturnValue({ data: null, isLoading: false, error: new Error('grades down'), refetch: mockRefetch });
    wrap(<TermReportCard studentId="student-error" termId="term-error" />);

    expect(screen.getByText('Report unavailable')).toBeInTheDocument();
    expect(screen.getByText(/Printing and download are disabled/)).toBeInTheDocument();
    expect(screen.queryByText('Print')).toBeNull();
    expect(screen.queryByText('Download')).toBeNull();
    fireEvent.click(screen.getByText('Retry report'));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('preserves a verified zero report and enables both export actions', () => {
    mockUseStudentReport.mockReturnValue({
      data: {
        student: { name: 'Zero Learner', class: '3Z', admissionNumber: 'ZERO-1' },
        term: { id: 'term-zero', name: 'Empty Term' },
        attendance: { total: 0, present: 0, absent: 0, rate: 0 },
        academics: { overallAverage: 0, totalAssessments: 0, subjectPerformance: [] },
        generatedAt: '2026-08-14T00:00:00.000Z',
      },
      isLoading: false,
      error: null,
      refetch: mockRefetch,
    });
    wrap(<TermReportCard studentId="student-zero" termId="term-zero" />);

    expect(screen.getByText('Zero Learner')).toBeInTheDocument();
    expect(screen.getByText('Empty Term • 3Z • ZERO-1')).toBeInTheDocument();
    expect(screen.getByText('Print')).toBeInTheDocument();
    expect(screen.getByText('Download')).toBeInTheDocument();
  });
});
