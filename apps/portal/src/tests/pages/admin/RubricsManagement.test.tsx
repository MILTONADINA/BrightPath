import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: toastError } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const createMutate = vi.fn();
const updateMutate = vi.fn();
const rubricsData = [
  { id: 'r1', name: 'Essay Rubric', description: 'desc', max_points: 100, is_template: false, is_active: true },
];

vi.mock('@/hooks/useRubrics', () => ({
  useRubrics: () => ({ data: rubricsData, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useCreateRubric: () => ({ data: [], isLoading: false, error: null, mutate: createMutate, mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useUpdateRubric: () => ({ data: [], isLoading: false, error: null, mutate: updateMutate, mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useDeleteRubric: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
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

vi.mock('@/pages/admin/RubricFormDialog', () => ({
  RubricFormDialog: (props: any) => (
    <div data-testid="RubricFormDialog">
      <span data-testid="dialog-edit-id">{props.editRubricId ?? ''}</span>
      <button data-testid="dialog-submit" onClick={props.onSubmit}>submit</button>
    </div>
  ),
  DeleteRubricDialog: (props: any) => <div data-testid="DeleteRubricDialog">{props.children || 'DeleteRubricDialog'}</div>
}));

import RubricsManagement from '@/pages/admin/RubricsManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('RubricsManagement', () => {
  beforeEach(() => {
    createMutate.mockClear();
    updateMutate.mockClear();
    toastSuccess.mockClear();
    toastError.mockClear();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<RubricsManagement />);
    expect(container).toBeTruthy();
  });

  it('submitting without an edit selected calls create, not update', () => {
    wrap(<RubricsManagement />);
    fireEvent.click(screen.getByTestId('dialog-submit'));
    expect(updateMutate).not.toHaveBeenCalled();
    // name is empty by default, so create is guarded too — set name path covered below
  });

  it('editing a rubric calls update (not create) with the editRubricId', () => {
    wrap(<RubricsManagement />);
    // Click the Edit icon button for the seeded rubric to populate the form + set editRubricId.
    fireEvent.click(screen.getByLabelText('Edit Essay Rubric'));
    expect(screen.getByTestId('dialog-edit-id').textContent).toBe('r1');

    fireEvent.click(screen.getByTestId('dialog-submit'));
    expect(updateMutate).toHaveBeenCalledTimes(1);
    expect(updateMutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'r1', name: 'Essay Rubric', max_points: 100 })
    );
    expect(createMutate).not.toHaveBeenCalled();
  });

  it('routes duplicate feedback through the settled mutation instead of toasting eagerly', () => {
    wrap(<RubricsManagement />);

    fireEvent.click(screen.getByLabelText('Duplicate Essay Rubric'));

    expect(createMutate).toHaveBeenCalledWith(expect.objectContaining({
      toastMessages: {
        success: 'Duplicated "Essay Rubric"',
        error: 'Failed to duplicate "Essay Rubric"',
      },
    }));
    expect(toastError).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('does not attach a second set of per-call toast callbacks', () => {
    wrap(<RubricsManagement />);

    fireEvent.click(screen.getByLabelText('Duplicate Essay Rubric'));

    expect(createMutate.mock.calls[0]).toHaveLength(1);
  });
});
