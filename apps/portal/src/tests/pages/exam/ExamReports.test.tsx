import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const reportReads = vi.hoisted(() => ({ terms: vi.fn(), classes: vi.fn(), courses: vi.fn(), stats: vi.fn() }));
vi.mock('@/lib/api/exams', () => ({
  fetchTermsForExamReports: (...args: unknown[]) => reportReads.terms(...args),
  fetchClassSections: (...args: unknown[]) => reportReads.classes(...args),
  fetchCoursesForReports: (...args: unknown[]) => reportReads.courses(...args),
  fetchExamReportStats: (...args: unknown[]) => reportReads.stats(...args),
  generatePdfReport: vi.fn(),
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: any) => <div data-testid="reports-error">{title}</div>,
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

import ExamReports from '@/pages/exam/ExamReports';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  qc.clear();
  reportReads.terms.mockReset().mockResolvedValue([]);
  reportReads.classes.mockReset().mockResolvedValue([]);
  reportReads.courses.mockReset().mockResolvedValue([]);
  reportReads.stats.mockReset().mockResolvedValue(null);
});

describe('ExamReports', () => {
  it('loads tenant terms/classes/courses, auto-selects the current term and requests its stats', async () => {
    reportReads.terms.mockResolvedValue([
      { id: 'term-old', name: 'Term 1', is_current: false },
      { id: 'term-now', name: 'Term 2', is_current: true },
    ]);
    const { findByText, getByText } = wrap(<ExamReports />);
    expect(await findByText(/No data available for the selected criteria/)).toBeTruthy();
    expect(getByText('Report Generator')).toBeTruthy();
    expect(reportReads.terms).toHaveBeenCalledWith('t1');
    expect(reportReads.classes).toHaveBeenCalledWith('t1');
    expect(reportReads.courses).toHaveBeenCalledWith('t1');
    expect(reportReads.stats).toHaveBeenCalledWith('t1', 'term-now', undefined, undefined);
  });

  it.each(['terms', 'classes', 'courses'] as const)('renders a distinct error when the %s report dependency rejects', async (read) => {
    reportReads[read].mockRejectedValue(new Error('offline'));
    const { getByTestId, queryByText } = wrap(<ExamReports />);
    await waitFor(() => expect(getByTestId('reports-error')).toHaveTextContent('Failed to load exam reports'));
    expect(queryByText('Report Generator')).toBeNull();
  });

  it('renders a distinct error instead of a no-data preview when statistics reject', async () => {
    reportReads.terms.mockResolvedValue([{ id: 'term-1', name: 'Term 1', is_current: true }]);
    reportReads.stats.mockRejectedValue(new Error('offline'));
    const { getByTestId, queryByText } = wrap(<ExamReports />);
    await waitFor(() => expect(getByTestId('reports-error')).toHaveTextContent('Failed to load exam reports'));
    expect(queryByText(/No data available for the selected criteria/)).toBeNull();
  });
});
