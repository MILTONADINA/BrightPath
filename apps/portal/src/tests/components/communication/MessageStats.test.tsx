import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ fetchStats: vi.fn() }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/api/communication', () => ({ fetchMessageStats: h.fetchStats }));

import MessageStats from '@/components/communication/MessageStats';

const wrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MessageStats /></QueryClientProvider>);
};

const cardValue = (title: string) => screen.getByText(title).parentElement?.parentElement?.textContent;

describe('MessageStats', () => {
  beforeEach(() => {
    h.fetchStats.mockReset();
  });

  it('shows a loading status, then the four stat cards with the fetched totals', async () => {
    h.fetchStats.mockResolvedValue({ total: 42, sent: 30, received: 12, unread: 5 });
    wrap();
    expect(screen.getByRole('status', { name: 'Loading message statistics' })).toBeInTheDocument();
    await screen.findByText('Total Messages');
    expect(cardValue('Total Messages')).toBe('Total Messages42');
    expect(cardValue('Sent')).toBe('Sent30');
    expect(cardValue('Received')).toBe('Received12');
    expect(cardValue('Unread')).toBe('Unread5');
    expect(h.fetchStats).toHaveBeenCalledTimes(1);
  });

  it('shows a retryable "Message statistics unavailable" error instead of zero totals when the read fails', async () => {
    h.fetchStats.mockImplementation(() => Promise.reject(new Error('denied')));
    wrap();
    expect(await screen.findByText('Message statistics unavailable')).toBeInTheDocument();
    expect(screen.queryByText('Total Messages')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button'));
    await waitFor(() => expect(h.fetchStats).toHaveBeenCalledTimes(2));
  });
});
