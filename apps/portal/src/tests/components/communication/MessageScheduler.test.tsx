import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  toast: vi.fn(),
  createAnnouncement: vi.fn(),
}));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/lib/api/communication', () => ({
  createAnnouncement: (...args: unknown[]) => h.createAnnouncement(...args),
}));

// Native <select> stand-in so the test can choose channel/recipients by value.
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: { children: ReactNode; value: string; onValueChange: (v: string) => void }) => (
    <select data-testid="select" value={value} onChange={(e) => onValueChange(e.target.value)}>{children}</select>
  ),
  SelectContent: ({ children }: { children: ReactNode }) => <>{children}</>,
  SelectItem: ({ children, value, disabled }: { children: ReactNode; value: string; disabled?: boolean }) => (
    <option value={value} disabled={disabled}>{children}</option>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
}));

const FUTURE = new Date(2099, 0, 15);
vi.mock('@/components/ui/calendar', () => ({
  Calendar: ({ onSelect }: { onSelect: (d: Date) => void }) => (
    <button type="button" onClick={() => onSelect(FUTURE)}>pick-date</button>
  ),
}));

import { MessageScheduler } from '@/components/communication/MessageScheduler';

const wrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MessageScheduler /></QueryClientProvider>);
};

describe('MessageScheduler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.createAnnouncement.mockResolvedValue({ id: 'ann-1' });
  });

  it('shows the scheduler card with channel and recipient options, WhatsApp marked unavailable', () => {
    wrap();
    expect(screen.getAllByText('Schedule Message')).toHaveLength(2);
    expect(screen.getByText('Schedule messages to be sent at a specific date and time')).toBeInTheDocument();
    expect(screen.getAllByTestId('select')[0]).toHaveValue('email');
    expect(screen.getByRole('option', { name: 'WhatsApp (Unavailable)' })).toBeDisabled();
    expect(screen.getByRole('option', { name: 'All Parents' })).toBeInTheDocument();
  });

  it('refuses to schedule with missing fields: no announcement is created and an error toast is shown', async () => {
    wrap();
    fireEvent.click(screen.getByRole('button', { name: /Schedule Message/ }));
    await waitFor(() => {
      expect(h.toast).toHaveBeenCalledWith({
        title: 'Message was not scheduled',
        description: 'Please fill in all required fields',
        variant: 'destructive',
      });
    });
    expect(h.createAnnouncement).not.toHaveBeenCalled();
  });

  it('creates a scheduled announcement with the exact subject, audience, channel and publish time', async () => {
    wrap();
    const [channel, recipients] = screen.getAllByTestId('select');
    fireEvent.change(channel, { target: { value: 'sms' } });
    fireEvent.change(recipients, { target: { value: 'all_parents' } });
    fireEvent.change(screen.getByPlaceholderText('Message subject'), { target: { value: '  Sports day  ' } });
    fireEvent.change(screen.getByPlaceholderText('Type your message here...'), { target: { value: 'Bring kits' } });
    fireEvent.click(screen.getByRole('button', { name: 'pick-date' }));
    fireEvent.change(screen.getByLabelText('Schedule Time'), { target: { value: '09:30' } });
    expect(screen.getByText('Scheduled for:')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Schedule Message/ }));

    await waitFor(() => {
      expect(h.createAnnouncement).toHaveBeenCalledWith({
        title: 'Sports day',
        content: 'Bring kits',
        target_audience: 'all_parents',
        priority: 'normal',
        publish_at: new Date('2099-01-15T09:30').toISOString(),
        channels: ['sms'],
      });
    });
    await waitFor(() => {
      expect(h.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Message scheduled' }));
    });
    expect(screen.getByPlaceholderText('Message subject')).toHaveValue('');
  });

  it('reports a backend failure instead of claiming success', async () => {
    h.createAnnouncement.mockRejectedValue(new Error('Forbidden'));
    wrap();
    const [, recipients] = screen.getAllByTestId('select');
    fireEvent.change(recipients, { target: { value: 'all_staff' } });
    fireEvent.change(screen.getByPlaceholderText('Message subject'), { target: { value: 'Meeting' } });
    fireEvent.change(screen.getByPlaceholderText('Type your message here...'), { target: { value: 'At 4pm' } });
    fireEvent.click(screen.getByRole('button', { name: 'pick-date' }));
    fireEvent.change(screen.getByLabelText('Schedule Time'), { target: { value: '16:00' } });
    fireEvent.click(screen.getByRole('button', { name: /Schedule Message/ }));
    await waitFor(() => {
      expect(h.toast).toHaveBeenCalledWith({
        title: 'Message was not scheduled',
        description: 'Forbidden',
        variant: 'destructive',
      });
    });
    expect(h.toast).not.toHaveBeenCalledWith(expect.objectContaining({ title: 'Message scheduled' }));
  });
});
