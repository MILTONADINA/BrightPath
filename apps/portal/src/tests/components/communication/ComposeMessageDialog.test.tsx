import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  send: vi.fn(),
  profile: { id: 'u1', tenant_id: 't1' } as { id: string; tenant_id: string | null },
}));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: mocks.profile }) }));
vi.mock('@/lib/api/communication', () => ({ sendBroadcastByRecipientType: mocks.send }));

import ComposeMessageDialog from '@/components/communication/ComposeMessageDialog';

const wrap = (ui: ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
};

async function fillAndSubmit() {
  fireEvent.click(screen.getByRole('button', { name: /Compose Message/ }));
  expect(await screen.findByText('Compose New Message')).toBeInTheDocument();
  const [recipients] = screen.getAllByRole('combobox');
  fireEvent.mouseDown(recipients);
  fireEvent.click(await screen.findByRole('option', { name: 'All Parents' }));
  fireEvent.change(screen.getByPlaceholderText('Enter message subject'), { target: { value: 'Closing early' } });
  fireEvent.change(screen.getByPlaceholderText('Type your message here...'), { target: { value: 'School closes at noon.' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send Message' }));
}

describe('ComposeMessageDialog', () => {
  beforeEach(() => {
    mocks.toast.mockReset();
    mocks.send.mockReset();
    mocks.profile = { id: 'u1', tenant_id: 't1' };
  });

  it('shows the compose trigger and keeps the form closed until it is clicked', () => {
    wrap(<ComposeMessageDialog />);
    expect(screen.getByRole('button', { name: /Compose Message/ })).toBeInTheDocument();
    expect(screen.queryByText('Compose New Message')).not.toBeInTheDocument();
  });

  it('blocks submit with validation messages and sends nothing when fields are empty', async () => {
    wrap(<ComposeMessageDialog />);
    fireEvent.click(screen.getByRole('button', { name: /Compose Message/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Send Message' }));
    expect(await screen.findByText('Recipient type is required')).toBeInTheDocument();
    expect(screen.getByText('Subject is required')).toBeInTheDocument();
    expect(screen.getByText('Message body is required')).toBeInTheDocument();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it('sends the broadcast with the chosen recipients, subject, body and default priority', async () => {
    mocks.send.mockResolvedValue({ ok: true });
    wrap(<ComposeMessageDialog />);
    await fillAndSubmit();
    await waitFor(() =>
      expect(mocks.send).toHaveBeenCalledWith({
        subject: 'Closing early',
        body: 'School closes at noon.',
        priority: 'normal',
        recipientType: 'all_parents',
      }),
    );
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith({
      title: 'Message sent',
      description: 'Your message has been sent successfully',
    }));
  });

  it('reports the backend failure in a destructive toast', async () => {
    mocks.send.mockRejectedValue(new Error('broadcast refused'));
    wrap(<ComposeMessageDialog />);
    await fillAndSubmit();
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith({
      title: 'Error sending message',
      description: 'broadcast refused',
      variant: 'destructive',
    }));
  });
});
