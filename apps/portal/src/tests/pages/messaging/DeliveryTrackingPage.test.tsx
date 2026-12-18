import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

interface DeliveryFixture {
  channel?: string;
  status?: string;
  deliveredAt?: string | null;
  readAt?: string | null;
  errorMessage?: string | null;
}

const h = vi.hoisted(() => ({
  deliveryStatus: undefined as DeliveryFixture | undefined,
  isLoading: false,
  error: null as Error | null,
  useDeliveryTracking: vi.fn(),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/hooks/useDeliveryTracking', () => ({
  useDeliveryTracking: (messageId?: string) => {
    h.useDeliveryTracking(messageId);
    return { deliveryStatus: h.deliveryStatus, isLoading: h.isLoading, error: h.error };
  },
}));

import DeliveryTrackingPage from '@/pages/messaging/DeliveryTrackingPage';

const wrap = (url = '/messaging/delivery') =>
  render(<MemoryRouter initialEntries={[url]}><DeliveryTrackingPage /></MemoryRouter>);

describe('DeliveryTrackingPage', () => {
  beforeEach(() => {
    h.deliveryStatus = undefined;
    h.isLoading = false;
    h.error = null;
    h.useDeliveryTracking.mockReset();
  });

  it('asks for a message ID and does not pass one to the tracking hook when the URL has none', () => {
    wrap();
    expect(screen.getByText('Enter a message ID to track')).toBeInTheDocument();
    expect(h.useDeliveryTracking).toHaveBeenCalledWith(undefined);
  });

  it('tracks the ?id= message and shows its channel, status and provider error', () => {
    h.deliveryStatus = { channel: 'sms', status: 'failed', deliveredAt: null, readAt: null, errorMessage: 'Number unreachable' };
    wrap('/messaging/delivery?id=msg-77');
    expect(h.useDeliveryTracking).toHaveBeenCalledWith('msg-77');
    expect(screen.getByText('Message: msg-77')).toBeInTheDocument();
    expect(screen.getByText('sms')).toBeInTheDocument();
    expect(screen.getByText('failed')).toBeInTheDocument();
    expect(screen.getByText('Number unreachable')).toBeInTheDocument();
  });

  it('shows a progress indicator while loading', () => {
    h.isLoading = true;
    wrap('/messaging/delivery?id=msg-77');
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('Channel')).not.toBeInTheDocument();
  });

  it('shows "Failed to load" when the delivery read fails', () => {
    h.error = new Error('denied');
    wrap('/messaging/delivery?id=msg-77');
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('Channel')).not.toBeInTheDocument();
  });
});
