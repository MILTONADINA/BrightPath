import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { FeeRemindersLogsTab } from '@/pages/finance/FeeRemindersLogsTab';
import type { FeeReminderLog } from '@/lib/api/financial';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FeeRemindersLogsTab', () => {
  it('shows only the column headers when no send history has loaded', () => {
    const { getByText, getAllByRole } = wrap(<FeeRemindersLogsTab logs={undefined} />);
    expect(getByText('Send History')).toBeTruthy();
    expect(getByText('Rule ID')).toBeTruthy();
    expect(getAllByRole('row')).toHaveLength(1);
  });

  it('lists one row per reminder log with student, channel, status and rule', () => {
    const logs: FeeReminderLog[] = [
      { id: 'l1', rule_id: 'rule-a', student_id: 'stu-1', sent_at: '2026-03-01T09:00:00', channel: 'sms', status: 'delivered' },
      { id: 'l2', rule_id: 'rule-b', student_id: 'stu-2', sent_at: '2026-03-02T15:30:00', channel: 'email', status: 'failed' },
    ];
    const { getAllByRole } = wrap(<FeeRemindersLogsTab logs={logs} />);
    const rows = getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(rows[1].textContent).toBe('Mar 1, 9:00 AMstu-1smsdeliveredrule-a');
    expect(rows[2].textContent).toBe('Mar 2, 3:30 PMstu-2emailfailedrule-b');
  });
});
