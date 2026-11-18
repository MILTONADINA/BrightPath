import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1', getCurrentOrganizationId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const useCompetencyUnitsMock = vi.fn((..._args: unknown[]) => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }));

vi.mock('@/hooks/useTvet', () => ({
  useCompetencyUnits: (...args: unknown[]) => useCompetencyUnitsMock(...args),
  useCreateCompetencyUnit: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useUpdateCompetencyUnit: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useDeleteCompetencyUnit: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useAcademicData', () => ({
  usePrograms: () => ({ data: [{ id: 'p1', name: 'Electrical Engineering' }], isLoading: false, error: null }),
}));

vi.mock('@/hooks/useDebounce', () => ({
  useDebounce: <T,>(value: T) => value,
}));

vi.mock('@/hooks/useTvet/competencyUnitVersions', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('@/hooks/useTvet/competencyUnitVersions');
  return {
    ...actual,
    useTvetCompetencyUnitVersions: () => ({
      data: {
        data: [
          { id: 'v1', unit_key: 'CNC-1', version_no: 1, title: 'CNC', state: 'ACTIVE' },
          { id: 'v2', unit_key: 'WIRE-1', version_no: 1, title: 'Wire', state: 'ACTIVE' },
        ],
        total: 2,
      },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    }),
  };
});

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/EmptyState', () => ({
  EmptyState: ({ children, ...props }: any) => <div data-testid="emptystate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/pages/tvet/CompetencyUnitDialog', () => ({
  CompetencyUnitDialog: (props: any) => <div data-testid="CompetencyUnitDialog">{props.children || 'CompetencyUnitDialog'}</div>
}));

import CompetencyUnits from '@/pages/tvet/CompetencyUnits';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CompetencyUnits', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<CompetencyUnits />);
    expect(container).toBeTruthy();
  });

  it('filters the loaded catalogue page by unit key', () => {
    const { getByLabelText, queryByText } = wrap(<CompetencyUnits />);
    expect(queryByText('WIRE-1')).toBeTruthy();
    fireEvent.change(getByLabelText('Filter this page by unit key'), { target: { value: 'CNC' } });
    expect(queryByText('CNC-1')).toBeTruthy();
    expect(queryByText('WIRE-1')).toBeNull();
  });
});
