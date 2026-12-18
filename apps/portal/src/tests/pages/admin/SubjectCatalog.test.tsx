import { beforeEach, describe, it, expect, vi } from 'vitest';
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

const subjectReads = vi.hoisted(() => ({
  subjects: {
    data: { items: [] as any[], meta: { page: 1, limit: 50, total: 0, hasMore: false }, categoryCounts: [] },
    isLoading: false,
    error: null as Error | null,
    refetch: vi.fn(),
  },
  optionGroups: { data: [] as any[], error: null as Error | null, refetch: vi.fn() },
}));
vi.mock('@/hooks/useSubjectCatalog', () => ({
  useSubjectsPage: () => subjectReads.subjects,
  useOptionGroups: () => subjectReads.optionGroups,
  useCreateSubject: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateSubject: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteSubject: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div data-testid="subject-error">{title}<button onClick={retry}>Retry</button></div>,
}));

vi.mock('@/pages/admin/SubjectsTable', () => ({
  SubjectsTable: (props: any) => <div data-testid="SubjectsTable">{props.children || 'SubjectsTable'}</div>
}));

vi.mock('@/pages/admin/SubjectFormDialog', () => ({
  SubjectFormDialog: (props: any) => <div data-testid="SubjectFormDialog">{props.children || 'SubjectFormDialog'}</div>,
  DeleteSubjectDialog: (props: any) => <div data-testid="DeleteSubjectDialog">{props.children || 'DeleteSubjectDialog'}</div>
}));

import SubjectCatalog from '@/pages/admin/SubjectCatalog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SubjectCatalog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    subjectReads.subjects = {
      data: { items: [], meta: { page: 1, limit: 50, total: 0, hasMore: false }, categoryCounts: [] },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    };
    subjectReads.optionGroups = { data: [], error: null, refetch: vi.fn() };
  });

  it('shows the Subject Catalog with zero-count tabs and the "No subjects created yet" state for an empty catalog', () => {
    wrap(<SubjectCatalog />);
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'Subject Catalog');
    expect(screen.getByText('All Subjects (0)')).toBeInTheDocument();
    expect(screen.getByText('Core (0)')).toBeInTheDocument();
    expect(screen.getByText('Electives (0)')).toBeInTheDocument();
    expect(screen.getByText('Categories (0)')).toBeInTheDocument();
    expect(screen.getByText('No subjects created yet')).toBeInTheDocument();
    expect(screen.queryByTestId('subject-error')).toBeNull();
  });

  it.each(['subjects', 'optionGroups'] as const)('renders and retries a %s rejection before zero-count tabs', (key) => {
    subjectReads[key].error = new Error(`${key} outage`);
    wrap(<SubjectCatalog />);
    expect(screen.getByTestId('subject-error')).toHaveTextContent('Subject catalog unavailable');
    expect(screen.queryByTestId('tabs')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(subjectReads[key].refetch).toHaveBeenCalledTimes(1);
  });
});
