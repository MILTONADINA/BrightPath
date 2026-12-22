import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const alumniQueries = vi.hoisted(() => ({
  alumni: { data: [], isLoading: false, error: null as Error | null, refetch: vi.fn() },
  stats: { data: {}, isLoading: false, error: null as Error | null, refetch: vi.fn() },
  fetchStudents: vi.fn(),
}));

vi.mock('@/lib/api/students', () => ({ fetchStudentsBasicList: alumniQueries.fetchStudents }));
vi.mock('@/hooks/useAlumni', () => ({
  useAlumni: () => alumniQueries.alumni,
  useCreateAlumni: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useAlumniStats: () => alumniQueries.stats,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <button data-testid="errorstate" onClick={retry}>{title}</button>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import AlumniManagement from '@/pages/admin/AlumniManagement';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  alumniQueries.alumni.error = null;
  alumniQueries.stats.error = null;
  alumniQueries.alumni.refetch.mockReset();
  alumniQueries.stats.refetch.mockReset();
  alumniQueries.fetchStudents.mockReset().mockResolvedValue([]);
});

describe('AlumniManagement', () => {
  it('loads the student selector list and shows the no-alumni empty state for an empty alumni read', async () => {
    const { getByText, getByTestId } = wrap(<AlumniManagement />);
    expect(getByTestId('pageheader')).toHaveAttribute('title', 'Alumni Management');
    expect(getByText('No alumni records')).toBeInTheDocument();
    await waitFor(() => expect(alumniQueries.fetchStudents).toHaveBeenCalledTimes(1));
  });

  it('REGRESSION INV-TRUTH-001: shows and retries a rejected student-selector read', async () => {
    alumniQueries.fetchStudents.mockRejectedValue(new Error('student directory unavailable'));
    const { getByTestId, queryByText } = wrap(<AlumniManagement />);

    await waitFor(() => expect(getByTestId('errorstate')).toHaveTextContent('Failed to load'));
    expect(queryByText('Select a student')).toBeNull();
    fireEvent.click(getByTestId('errorstate'));
    await waitFor(() => expect(alumniQueries.fetchStudents).toHaveBeenCalledTimes(2));
    expect(alumniQueries.alumni.refetch).toHaveBeenCalledTimes(1);
    expect(alumniQueries.stats.refetch).toHaveBeenCalledTimes(1);
  });
});
