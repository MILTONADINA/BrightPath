import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

const lms = vi.hoisted(() => {
  const mutation = { mutate: vi.fn(), isPending: false };
  return {
    state: { data: undefined as unknown, isLoading: false, error: null as Error | null },
    mutation,
    tableProps: vi.fn(),
  };
});
vi.mock('@/hooks/useCourseMaterials', () => ({
  useCourseMaterials: () => lms.state,
  useUploadCourseMaterial: () => lms.mutation,
  usePublishCourseMaterial: () => lms.mutation,
  useDeleteCourseMaterial: () => lms.mutation,
  useDownloadCourseMaterial: () => lms.mutation,
}));

vi.mock('@/pages/teacher/MaterialsTable', () => ({
  MaterialsTable: (props: { materials?: Array<{ id: string }> }) => {
    lms.tableProps(props);
    return <div data-testid="MaterialsTable">{(props.materials ?? []).map((m) => m.id).join(',')}</div>;
  }
}));

vi.mock('@/pages/teacher/UploadMaterialDialog', () => ({
  UploadMaterialDialog: (props: any) => <div data-testid="UploadMaterialDialog">{props.children || 'UploadMaterialDialog'}</div>
}));

import CourseMaterials from '@/pages/teacher/CourseMaterials';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CourseMaterials', () => {
  beforeEach(() => {
    Object.assign(lms.state, { data: undefined, isLoading: false, error: null });
    lms.tableProps.mockClear();
  });

  it('shows only the spinner while materials load', () => {
    lms.state.isLoading = true;
    wrap(<CourseMaterials />);
    expect(screen.getByTestId('loadingspinner')).toBeInTheDocument();
    expect(screen.queryByTestId('MaterialsTable')).toBeNull();
  });

  it('shows the load-failure state when the materials query errors', () => {
    lms.state.error = new Error('500');
    wrap(<CourseMaterials />);
    expect(screen.getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load materials');
    expect(screen.queryByTestId('MaterialsTable')).toBeNull();
  });

  it('counts total/published/draft materials and hands every material to the table', () => {
    lms.state.data = [
      { id: 'm1', title: 'Algebra notes', visibility: 'public' },
      { id: 'm2', title: 'Biology slides', visibility: 'students_only' },
      { id: 'm3', title: 'Chem draft', visibility: 'draft' },
    ];
    wrap(<CourseMaterials />);
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'Course Materials');
    const tile = (label: string) => screen.getByText(label).closest('[data-testid="card"]');
    expect(tile('Total Materials')).toHaveTextContent('3');
    expect(tile('Published')).toHaveTextContent('2');
    expect(tile('Draft')).toHaveTextContent('1');
    expect(screen.getByTestId('MaterialsTable')).toHaveTextContent('m1,m2,m3');
  });
});
