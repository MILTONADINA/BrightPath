import { describe, it, expect, vi, beforeEach } from 'vitest';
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

const messaging = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock('@/hooks/useMessaging', () => ({ useMessaging: () => messaging.current }));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <button data-testid="messaging-error" onClick={retry}>{title}</button>,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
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

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, ...props }: any) => <div data-testid="switch" {...props}>{children}</div>
}));

import MessagingChannelsPage from '@/pages/messaging/MessagingChannelsPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  messaging.current = {
    channels: [], optIns: [], channelsError: null, optInsError: null,
    refetchChannels: vi.fn(), refetchOptIns: vi.fn(), updateOptIn: vi.fn(), isUpdating: false,
  };
});

describe('MessagingChannelsPage', () => {
  it('shows "No channels" and 0% coverage when nothing is configured', () => {
    const { getByText } = wrap(<MessagingChannelsPage />);
    expect(getByText('No channels')).toBeInTheDocument();
    expect(getByText('Coverage').parentElement?.nextElementSibling?.textContent).toBe('0%');
  });

  it('counts channels, active channels and opt-ins, and lists each channel row', () => {
    messaging.current = {
      ...messaging.current,
      channels: [
        { id: 'c1', channel_type: 'sms', provider: 'Africas Talking', is_active: true },
        { id: 'c2', channel_type: 'email', is_active: false },
      ],
      optIns: [
        { id: 'o1', channel_type: 'sms', opted_in: true },
        { id: 'o2', channel_type: 'push', opted_in: false },
        { id: 'o3', channel_type: 'whatsapp', opted_in: true },
      ],
    };
    const { getAllByTestId } = wrap(<MessagingChannelsPage />);
    const stat = (t: string) =>
      getAllByTestId('cardtitle').find((el) => el.textContent === t)?.parentElement?.nextElementSibling?.textContent;
    expect(stat('Channels')).toBe('2');
    expect(stat('Active')).toBe('1');
    expect(stat('Opt-Ins')).toBe('2');
    expect(stat('Coverage')).toBe('67%');
    const rows = getAllByTestId('tablerow').map((r) => r.textContent);
    expect(rows).toEqual(['ChannelProviderStatus', ' smsAfricas TalkingActive', ' email-Inactive']);
  });

  it.each(['channelsError', 'optInsError'])('does not render zero messaging facts when %s is set', (key) => {
    const retry = vi.fn();
    messaging.current = { ...messaging.current, [key]: new Error('offline'),
      refetchChannels: retry, refetchOptIns: retry };
    const { getByTestId, queryByText } = wrap(<MessagingChannelsPage />);
    expect(getByTestId('messaging-error')).toHaveTextContent('Failed to load messaging settings');
    expect(queryByText('Coverage')).toBeNull();
  });
});
