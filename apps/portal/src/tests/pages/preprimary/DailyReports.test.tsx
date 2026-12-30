import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { tenantTodayMock, formatDbDateMock, reportsState } = vi.hoisted(() => ({
  tenantTodayMock: vi.fn(() => '2026-08-21'),
  formatDbDateMock: vi.fn((value: string) => `tenant-label:${value}`),
  reportsState: { error: null as Error | null },
}));

// Capture the order of save vs send so we can assert serialization.
const callOrder: string[] = [];
const saveMutateAsync = vi.fn(async () => {
  await new Promise((r) => setTimeout(r, 5));
  callOrder.push('save');
});
const sendMutateAsync = vi.fn(async () => {
  callOrder.push('send');
});

vi.mock('@/hooks/useDailyReports', () => ({
  useDailyReportDay: () => ({ today: '2026-08-21', isReady: true }),
  useEcdChildrenForReports: () => ({
    data: [{ id: 'c1', first_name: 'Ada', last_name: 'Lovelace' }],
    error: null, refetch: vi.fn(),
  }),
  useTodaysReports: () => ({ data: [], error: reportsState.error, refetch: vi.fn() }),
  useChildReport: () => ({ data: null, error: null, refetch: vi.fn() }),
  useSaveDailyReport: () => ({ mutateAsync: saveMutateAsync, mutate: vi.fn(), isPending: false }),
  useSendReportToParent: () => ({ mutateAsync: sendMutateAsync, mutate: vi.fn(), isPending: false }),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));
vi.mock('@/lib/date/tenant-day', () => ({ tenantToday: tenantTodayMock }));
vi.mock('@/lib/db-calendar-date', () => ({ formatDbDate: formatDbDateMock }));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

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

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import DailyReports from '@/pages/preprimary/DailyReports';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DailyReports', () => {
  it('INV-TRUTH-001: distinguishes a reports outage from zero completed reports', () => {
    reportsState.error = new Error('offline');
    const { getByTestId, queryByText } = wrap(<DailyReports />);
    expect(getByTestId('read-error')).toBeTruthy();
    expect(queryByText('Completed')).toBeNull();
    reportsState.error = null;
  });

  it('counts one child with no reports yet and asks the teacher to pick a child', () => {
    const { getByText } = wrap(<DailyReports />);
    expect(getByText('Total Children').closest('[data-testid="card"]')?.textContent).toContain('1');
    expect(getByText('1 pending')).toBeTruthy();
    expect(getByText('Ada Lovelace')).toBeTruthy();
    expect(getByText('Select a child from the list to create or edit their daily report')).toBeTruthy();
    expect(saveMutateAsync).not.toHaveBeenCalled();
  });

  it('INV-TIME-001: labels the reporting day in the tenant timezone', () => {
    const { getByText } = wrap(<DailyReports />);

    expect(getByText(/tenant-label:2026-08-21/)).toBeTruthy();
    expect(formatDbDateMock).toHaveBeenCalledWith('2026-08-21', 'EEEE, MMMM d, yyyy', '');
  });

  it('awaits the save before sending so the report row is persisted first', async () => {
    callOrder.length = 0;
    saveMutateAsync.mockClear();
    sendMutateAsync.mockClear();
    const { getByText, getAllByTestId } = wrap(<DailyReports />);

    // Select the child to reveal the form.
    fireEvent.click(getByText('Ada Lovelace'));
    // Pick a mood (enables the Save/Send buttons).
    fireEvent.click(getByText(/Happy/));
    // Click "Send to Parent".
    fireEvent.click(getByText('Send to Parent'));

    // Flush the awaited mutateAsync chain.
    await vi.waitFor(() => expect(sendMutateAsync).toHaveBeenCalled());

    expect(saveMutateAsync).toHaveBeenCalledTimes(1);
    expect(sendMutateAsync).toHaveBeenCalledTimes(1);
    // Save must resolve before send fires (no race on first-time create+send).
    expect(callOrder).toEqual(['save', 'send']);
    expect(getAllByTestId('button').length).toBeGreaterThan(0);
  });
});
