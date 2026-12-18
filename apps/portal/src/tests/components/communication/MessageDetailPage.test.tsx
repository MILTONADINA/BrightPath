import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({ messageId: 'm1' }), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

const messageHook = vi.hoisted(() => {
  const state = { data: null, isLoading: true, error: null as Error | null, refetch: vi.fn() };
  return { state, useMessage: vi.fn((_id: string | undefined) => state) };
});
vi.mock('@/hooks/useMessages', () => ({ useMessage: messageHook.useMessage }));

vi.mock('@/lib/api/communication', () => ({
  fetchBroadcastLogById: vi.fn()
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/components/communication/MessageDeliveryStatus', () => ({
  MessageDeliveryStatus: (props: any) => <div data-testid="MessageDeliveryStatus">{props.children || 'MessageDeliveryStatus'}</div>
}));

import { MessageDetailPage } from '@/components/communication/MessageDetailPage';
import { fetchBroadcastLogById } from '@/lib/api/communication';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MessageDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(messageHook.state, { data: null, isLoading: true, error: null });
  });

  it('looks up the routed message id and shows the loading message while the internal message loads', () => {
    vi.mocked(fetchBroadcastLogById).mockReturnValue(new Promise(() => undefined));
    wrap(<MessageDetailPage />);
    expect(messageHook.useMessage).toHaveBeenCalledWith('m1');
    expect(screen.getByText('Loading message details...')).toBeInTheDocument();
    expect(screen.queryByText('Message Details')).toBeNull();
  });

  it('falls back to the broadcast log for the same id and shows "Message not found" when it is absent', async () => {
    Object.assign(messageHook.state, { isLoading: false });
    vi.mocked(fetchBroadcastLogById).mockResolvedValue(null);
    wrap(<MessageDetailPage />);
    expect(await screen.findByText('Message not found')).toBeInTheDocument();
    expect(fetchBroadcastLogById).toHaveBeenCalledWith('m1');
  });

  it('shows the unavailable error state when both the message and broadcast lookups fail', async () => {
    Object.assign(messageHook.state, { isLoading: false, error: new Error('internal down') });
    vi.mocked(fetchBroadcastLogById).mockRejectedValue(new Error('broadcast down'));
    wrap(<MessageDetailPage />);
    expect(await screen.findByText('Message details unavailable')).toBeInTheDocument();
    expect(screen.queryByText('Message not found')).toBeNull();
  });
});
