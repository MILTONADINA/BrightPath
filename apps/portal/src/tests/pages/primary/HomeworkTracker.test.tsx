import { afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const homeworkState = vi.hoisted(() => ({ error: null as Error | null, rows: [] as any[] }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/hooks/useClasses', () => ({
  useClasses: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useSubjectCatalog', () => ({
  useSubjects: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

const useHomeworkAssignmentsSpy = vi.fn((..._args: unknown[]) => ({ data: homeworkState.rows, isLoading: false, error: homeworkState.error, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }),
}));

vi.mock('@/hooks/useTeacher', () => ({
  useHomeworkAssignments: (...args: unknown[]) => useHomeworkAssignmentsSpy(...(args as [])),
  useCreateHomeworkAssignment: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/pages/primary/CreateHomeworkDialog', () => ({
  CreateHomeworkDialog: (props: any) => <div data-testid="CreateHomeworkDialog">{props.children || 'CreateHomeworkDialog'}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

import HomeworkTracker from '@/pages/primary/HomeworkTracker';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('HomeworkTracker', () => {
  afterEach(() => {
    vi.useRealTimers();
    homeworkState.error = null;
    homeworkState.rows = [];
  });

  it('INV-TRUTH-001: distinguishes a homework outage from zero assignments', () => {
    homeworkState.error = new Error('offline');
    const { getByTestId, queryByText } = wrap(<HomeworkTracker />);
    expect(getByTestId('read-error')).toBeTruthy();
    expect(queryByText('No homework assignments found')).toBeNull();
    homeworkState.error = null;
  });

  it('renders without crashing', () => {
    const { container } = wrap(<HomeworkTracker />);
    expect(container).toBeTruthy();
  });

  it('maps the "all" class sentinel to undefined so the API omits classId (no empty-list bug)', () => {
    useHomeworkAssignmentsSpy.mockClear();
    wrap(<HomeworkTracker />);
    // selectedClass defaults to 'all' — the hook must receive undefined, never the
    // literal 'all' which the backend would filter class_id='all' against (zero rows).
    expect(useHomeworkAssignmentsSpy).toHaveBeenCalledWith('t1', undefined);
    for (const call of useHomeworkAssignmentsSpy.mock.calls) {
      expect(call[1]).not.toBe('all');
    }
  });

  it('uses the tenant calendar day for due-soon and overdue totals', () => {
    vi.useFakeTimers();
    // Mid-morning in Nairobi on the 23rd: a UTC-midnight serialization of the
    // 23rd is already an instant in the past, but its tenant calendar day has
    // not passed and must not be called overdue.
    vi.setSystemTime(new Date('2026-08-23T06:00:00.000Z'));
    homeworkState.rows = [
      { id: 'today', title: 'Due today', status: 'active', due_date: '2026-08-23T00:00:00.000Z' },
      { id: 'past', title: 'Past', status: 'active', due_date: '2026-08-22T00:00:00.000Z' },
      { id: 'soon', title: 'Soon', status: 'active', due_date: '2026-08-25T00:00:00.000Z' },
    ];
    wrap(<HomeworkTracker />);
    const cards = screen.getAllByTestId('card');
    const dueSoonCard = cards.find((card) => card.textContent?.includes('Due Soon'))!;
    const overdueCard = cards.find((card) => card.textContent?.includes('Overdue'))!;
    expect(within(dueSoonCard).getByText('2')).toBeTruthy();
    expect(within(overdueCard).getByText('1')).toBeTruthy();
  });
});
