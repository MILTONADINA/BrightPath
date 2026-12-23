import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

// `templates: []` rendered nothing, so the Message Templates tab was never
// exercised — which is how it came to read `template.channel`, a field the wire
// contract has never carried, and throw "Element type is invalid" on
// React.createElement(undefined).
const wire = vi.hoisted(() => ({
  templates: [] as unknown[],
  rules: [] as unknown[],
  error: null as Error | null,
  isLoading: false,
  refetch: vi.fn(),
  fetchMoreRules: vi.fn(),
  rulesHasMore: false,
  rulesLoadMoreError: null as Error | null,
  rulesSnapshotConflict: false,
  restartRulesFromFirstPage: vi.fn(),
  rulesTotal: 0,
  rulesActiveTotal: 0,
}));

vi.mock('@/hooks/useFeeRemindersData', () => ({
  useFeeRemindersData: () => ({
    rules: wire.rules,
    rulesTotal: wire.rulesTotal,
    rulesActiveTotal: wire.rulesActiveTotal,
    rulesHasMore: wire.rulesHasMore,
    rulesLoadMoreError: wire.rulesLoadMoreError,
    rulesSnapshotConflict: wire.rulesSnapshotConflict,
    restartRulesFromFirstPage: wire.restartRulesFromFirstPage,
    rulesFetchingMore: false,
    fetchMoreRules: wire.fetchMoreRules,
    rulesLoading: false,
    isLoading: wire.isLoading,
    error: wire.error,
    refetch: wire.refetch,
    templates: wire.templates,
    stats: {},
    logs: [],
    createRule: { isPending: false },
    createTemplate: { isPending: false },
    deleteRule: { isPending: false },
    isAddRuleOpen: false,
    setIsAddRuleOpen: vi.fn(),
    isAddTemplateOpen: false,
    setIsAddTemplateOpen: vi.fn(),
    newRule: { name: '', channel: 'sms', trigger_type: 'days_before_due', trigger_days: 3, min_amount_due: 0, template_id: '', is_active: true },
    setNewRule: vi.fn(),
    newTemplate: { name: '', channel: 'sms', content: '' },
    setNewTemplate: vi.fn(),
    handleCreateRule: vi.fn(),
    handleCreateTemplate: vi.fn(),
    handleToggleRule: vi.fn(),
    handleDeleteRule: vi.fn(),
  }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry: () => void }) => <button data-testid="error-state" onClick={retry}>error-state</button>,
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-state">loading-state</div>,
}));

vi.mock('@/components/finance/ReminderRuleDialog', () => ({
  ReminderRuleDialog: (props: any) => <div data-testid="ReminderRuleDialog">{props.children || 'ReminderRuleDialog'}</div>,
}));

vi.mock('@/pages/finance/FeeRemindersLogsTab', () => ({
  FeeRemindersLogsTab: (props: any) => <div data-testid="FeeRemindersLogsTab">{props.children || 'FeeRemindersLogsTab'}</div>,
}));

vi.mock('@/pages/finance/FeesSummaryStats', () => ({
  FeesSummaryStats: (props: any) => <div data-testid="FeesSummaryStats">{props.children || 'FeesSummaryStats'}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: (props: any) => <input type="checkbox" data-testid="switch" {...props} />,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea data-testid="textarea" {...props} />,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: (props: any) => <div data-testid="selectvalue" {...props} />,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
  DialogTrigger: ({ children, ...props }: any) => <div data-testid="dialogtrigger" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>,
}));

import FeeRemindersPage from '@/pages/finance/FeeRemindersPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FeeRemindersPage', () => {
  afterEach(() => {
    wire.error = null;
    wire.isLoading = false;
    wire.refetch.mockClear();
    wire.fetchMoreRules.mockClear();
    wire.rulesHasMore = false;
    wire.rulesLoadMoreError = null;
    wire.rulesSnapshotConflict = false;
    wire.restartRulesFromFirstPage.mockClear();
    wire.rulesTotal = 0;
    wire.rulesActiveTotal = 0;
  });

  it('shows only the loading state, with no reminder facts, while reminder data loads', () => {
    wire.isLoading = true;
    const { getByTestId, queryByRole, queryByTestId, queryByText } = wrap(<FeeRemindersPage />);
    expect(getByTestId('loading-state')).toBeInTheDocument();
    expect(queryByRole('heading', { name: 'Fee Reminders' })).toBeNull();
    expect(queryByTestId('FeesSummaryStats')).toBeNull();
    expect(queryByText('No reminder rules yet. Create one to get started.')).toBeNull();
  });

  it('shows the Fee Reminders heading and the empty-rules prompt when no rules exist', () => {
    wire.rules = [];
    const { getByRole, getByText, queryByTestId } = wrap(<FeeRemindersPage />);
    expect(getByRole('heading', { level: 1, name: 'Fee Reminders' })).toBeInTheDocument();
    expect(getByText('No reminder rules yet. Create one to get started.')).toBeInTheDocument();
    expect(queryByTestId('loading-state')).toBeNull();
    expect(queryByTestId('error-state')).toBeNull();
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<FeeRemindersPage />);
    expect(getByTestId('tabs')).toBeTruthy();
  });

  it('renders FeesSummaryStats', () => {
    const { getByTestId } = wrap(<FeeRemindersPage />);
    expect(getByTestId('FeesSummaryStats')).toBeTruthy();
  });

  it('renders ReminderRuleDialog', () => {
    const { getByTestId } = wrap(<FeeRemindersPage />);
    expect(getByTestId('ReminderRuleDialog')).toBeTruthy();
  });

  it('keeps rule 501 reachable through authoritative continuation', () => {
    wire.rules = Array.from({ length: 100 }, (_, index) => ({
      id: `rule-${index + 1}`,
      name: `Rule ${index + 1}`,
      channels: ['sms'],
      trigger_type: 'before_due',
      days_offset: 3,
      is_enabled: true,
    }));
    wire.rulesTotal = 501;
    wire.rulesActiveTotal = 501;
    wire.rulesHasMore = true;
    const { getByRole, getByText } = wrap(<FeeRemindersPage />);
    expect(getByText(/showing 100 of 501/)).toBeTruthy();
    expect(getByText(/501 active total/)).toBeTruthy();
    getByRole('button', { name: 'Load older rules (401 remaining)' }).click();
    expect(wire.fetchMoreRules).toHaveBeenCalledTimes(1);
  });

  it('keeps loaded rules visible and retries a failed continuation in place', () => {
    wire.rules = [
      {
        id: 'rule-1',
        name: 'Retained rule',
        channels: ['sms'],
        trigger_type: 'before_due',
        days_offset: 3,
        is_enabled: true,
      },
    ];
    wire.rulesTotal = 101;
    wire.rulesHasMore = true;
    wire.rulesLoadMoreError = new Error('continuation unavailable');

    const { getByRole, getByText, queryByTestId } = wrap(<FeeRemindersPage />);

    expect(getByText('Retained rule')).toBeTruthy();
    expect(queryByTestId('error-state')).toBeNull();
    expect(getByRole('alert').textContent).toContain(
      'The rules already loaded are still available',
    );
    getByRole('button', { name: 'Retry loading older rules' }).click();
    expect(wire.fetchMoreRules).toHaveBeenCalledTimes(1);
  });

  it('quarantines a changed reminder snapshot and offers a first-page restart', () => {
    wire.rules = [];
    wire.rulesSnapshotConflict = true;

    const { getByRole, queryByText } = wrap(<FeeRemindersPage />);

    expect(queryByText('No reminder rules yet. Create one to get started.')).toBeNull();
    expect(getByRole('alert').textContent).toContain('avoid showing a mixed snapshot');
    getByRole('button', { name: 'Restart from first page' }).click();
    expect(wire.restartRulesFromFirstPage).toHaveBeenCalledTimes(1);
  });

  it('renders a retryable unavailable state before any reminder facts', () => {
    wire.error = new Error('stats unavailable');
    const { getByTestId, queryByText } = wrap(<FeeRemindersPage />);
    getByTestId('error-state').click();
    expect(wire.refetch).toHaveBeenCalledTimes(1);
    expect(queryByText('Fee Reminders')).toBeNull();
  });

  describe('REGRESSION: Message Templates renders the real wire shape', () => {
    afterEach(() => {
      wire.templates = [];
      wire.rules = [];
    });

    it('reads `type`, the field /finance/message-templates emits', () => {
      // toDto: `type: m.channel?.[0] ?? 'email'`. There is no `channel` member.
      wire.templates = [
        { id: 'tpl-1', name: 'Overdue notice', type: 'sms', body: 'You owe' },
      ];
      const { container } = wrap(<FeeRemindersPage />);
      expect(container.textContent).toContain('Overdue notice');
      expect(container.textContent).toContain('sms');
    });

    it('does not crash on a channel it has no icon for', () => {
      wire.templates = [
        { id: 'tpl-2', name: 'Push notice', type: 'push', body: 'x' },
      ];
      // An unmapped type must fall back, not become createElement(undefined).
      const { container } = wrap(<FeeRemindersPage />);
      expect(container.textContent).toContain('Push notice');
    });

    it('does not crash on a rule whose channel has no icon', () => {
      wire.rules = [
        { id: 'r-1', name: 'Nudge', channels: ['push'], trigger_type: 'days_before_due', trigger_days: 3, is_active: true },
      ];
      const { container } = wrap(<FeeRemindersPage />);
      expect(container.textContent).toContain('Nudge');
    });
  });
});
