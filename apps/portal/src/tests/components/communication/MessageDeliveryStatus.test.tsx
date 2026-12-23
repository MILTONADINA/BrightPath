import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const messageRead = vi.hoisted(() => ({
  current: { data: null, isLoading: true, error: null as Error | null, refetch: vi.fn() },
}));

const deliveryApi = vi.hoisted(() => ({
  fetchRecipients: vi.fn(),
}));

vi.mock('@/lib/api/communication', () => ({
  fetchMessageDeliveryRecipients: deliveryApi.fetchRecipients,
}));

vi.mock('@/hooks/useMessages', () => ({
  useMessage: () => messageRead.current,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

import { MessageDeliveryStatus } from '@/components/communication/MessageDeliveryStatus';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MessageDeliveryStatus', () => {
  beforeEach(() => {
    qc.clear();
    vi.clearAllMocks();
    deliveryApi.fetchRecipients.mockResolvedValue([]);
    messageRead.current = { data: null, isLoading: true, error: null, refetch: vi.fn() };
  });

  it('fetches SMS delivery rows for the message and summarises delivered/pending/failed counts', async () => {
    deliveryApi.fetchRecipients.mockResolvedValueOnce([
      { id: 'd1', recipient_id: 'r1', recipient_name: 'Amina Parent', status: 'delivered', sent_at: null, delivered_at: null, read_at: null, error_message: null },
      { id: 'd2', recipient_id: 'r2', recipient_name: 'Kofi Parent', status: 'sent', sent_at: null, delivered_at: null, read_at: null, error_message: null },
    ]);

    wrap(<MessageDeliveryStatus messageId="id1" channel="sms" />);

    expect(await screen.findByText('Amina Parent')).toBeInTheDocument();
    expect(deliveryApi.fetchRecipients).toHaveBeenCalledWith('id1', 'sms');
    expect(screen.getByText('Kofi Parent')).toBeInTheDocument();
    expect(screen.getByText(/Tracking delivery for 2 recipient/)).toHaveTextContent('Tracking delivery for 2 recipients');
    expect(screen.getByText('DELIVERED')).toBeInTheDocument();
    expect(screen.getByText('SENT')).toBeInTheDocument();
  });

  it('states that no delivery information exists when the channel returns no rows', async () => {
    wrap(<MessageDeliveryStatus messageId="id1" channel="sms" />);
    expect(await screen.findByText('No delivery information available for this message.')).toBeInTheDocument();
  });

  it('renders a retryable query error instead of claiming delivery data is empty', () => {
    const refetch = vi.fn();
    messageRead.current = {
      data: null,
      isLoading: false,
      error: new Error('offline'),
      refetch,
    };

    wrap(<MessageDeliveryStatus messageId="id1" channel="internal" />);

    expect(screen.getByText(/Delivery information unavailable/)).toBeInTheDocument();
    expect(screen.queryByText(/No delivery information available/)).toBeNull();
    fireEvent.click(screen.getByText('Retry'));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('does not offer a fake resend action for failed delivery rows', async () => {
    deliveryApi.fetchRecipients.mockResolvedValueOnce([
      {
        id: 'delivery-1',
        recipient_id: 'recipient-1',
        recipient_name: 'Ada Parent',
        status: 'failed',
        sent_at: null,
        delivered_at: null,
        read_at: null,
        error_message: 'Provider rejected the message',
      },
    ]);

    wrap(<MessageDeliveryStatus messageId="message-1" channel="sms" />);

    expect(await screen.findByText('FAILED')).toBeInTheDocument();
    expect(screen.getByText('Provider rejected the message')).toBeInTheDocument();
    expect(screen.queryByText('Retry')).toBeNull();
    expect(screen.queryByText('Actions')).toBeNull();
  });
});
