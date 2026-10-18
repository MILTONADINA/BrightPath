import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

vi.mock('lucide-react', () => ({
  Users: () => <span data-testid="icon-users" />,
  Bus: () => <span />,
  MapPin: () => <span />,
  DollarSign: () => <span />,
  Eye: () => <span />,
  Pencil: () => <span />,
  Trash2: () => <span />,
  Plus: () => <span />,
  Search: () => <span />,
  X: () => <span />,
}));

// The source file uses Users as a global without importing it
const IconStub = () => null;
(globalThis as any).Users = IconStub;

const driverQueries = vi.hoisted(() => ({
  studentsError: null as Error | null,
  assignmentsError: null as Error | null,
  refetchStudents: vi.fn(),
  refetchAssignments: vi.fn(),
}));

vi.mock('@/hooks/useTransport', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useTransport')>();
  return {
    ...actual,
    useAssignStudentToRoute: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useRemoveStudentFromRoute: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useRouteAssignments: () => ({ data: [], isLoading: false, error: driverQueries.assignmentsError, refetch: driverQueries.refetchAssignments }),
    useRouteStops: () => ({ data: [], isLoading: false }),
    useAddRouteStop: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useDeleteRouteStop: () => ({ mutateAsync: vi.fn(), isPending: false }),
  };
});

vi.mock('@/hooks/useStudents', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useStudents')>();
  return {
    ...actual,
    useStudents: () => ({ data: [], isLoading: false, error: driverQueries.studentsError, refetch: driverQueries.refetchStudents }),
  };
});

vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...props }: any) => <button {...props}>{children}</button> }));
vi.mock('@/components/ui/input', () => ({ Input: (props: any) => <input {...props} /> }));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children, ...props }: any) => <span {...props}>{children}</span> }));
vi.mock('@/components/ui/checkbox', () => ({ Checkbox: (props: any) => <input type="checkbox" {...props} /> }));
vi.mock('@/components/ui/scroll-area', () => ({ ScrollArea: ({ children, ...props }: any) => <div {...props}>{children}</div> }));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: any) => <div data-testid="dialog">{children}</div>,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: any) => <div>{children}</div>,
  TabsList: ({ children }: any) => <div>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <button {...props}>{children}</button>,
  TabsContent: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ retry }: any) => <button data-testid="errorstate" onClick={retry}>Assignments unavailable</button> }));

// Mock RouteStopsDialog re-export
vi.mock('@/pages/admin/RouteStopsDialog', () => ({
  RouteStopsDialog: ({ routeId, onClose }: any) => <div data-testid="route-stops-dialog" data-route-id={routeId}><button onClick={onClose}>Close</button></div>,
}));

import { AssignStudentsDialog } from '@/pages/admin/TransportDriverTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  driverQueries.studentsError = null;
  driverQueries.assignmentsError = null;
  driverQueries.refetchStudents.mockReset();
  driverQueries.refetchAssignments.mockReset();
});

describe('AssignStudentsDialog', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <AssignStudentsDialog routeId="route-1" routeName="Route A" onClose={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('shows Assign Students to Route title', () => {
    const { getByTestId } = wrap(
      <AssignStudentsDialog routeId="route-1" routeName="Route A" onClose={vi.fn()} />
    );
    expect(getByTestId('dialog-title').textContent).toBe('Assign Students to Route');
  });

  it('shows route name in description', () => {
    const { getByText } = wrap(
      <AssignStudentsDialog routeId="route-1" routeName="Route A - North" onClose={vi.fn()} />
    );
    expect(getByText('Route A - North')).toBeTruthy();
  });

  it.each([
    ['studentsError', 'refetchStudents'],
    ['assignmentsError', 'refetchAssignments'],
  ] as const)('REGRESSION INV-TRUTH-001: guards a rejected %s read', (errorKey, refetchKey) => {
    driverQueries[errorKey] = new Error(`${errorKey} unavailable`);
    const { getByTestId, queryByText } = wrap(
      <AssignStudentsDialog routeId="route-1" routeName="Route A" onClose={vi.fn()} />
    );

    expect(getByTestId('errorstate')).toHaveTextContent('Assignments unavailable');
    expect(queryByText('All students are already assigned')).toBeNull();
    fireEvent.click(getByTestId('errorstate'));
    expect(driverQueries[refetchKey]).toHaveBeenCalledTimes(1);
  });
});
