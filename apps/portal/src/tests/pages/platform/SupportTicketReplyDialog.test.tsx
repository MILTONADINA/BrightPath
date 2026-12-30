import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <textarea data-testid="textarea" {...props}>{children}</textarea>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

import { SupportTicketReplyDialog } from '@/pages/platform/SupportTicketReplyDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleTicket = {
  id: 'ticket-1',
  subject: 'Cannot login',
  message: 'I cannot log into my account.',
  created_by: 'user@school.ac.ke',
  responses: [
    { message: 'We are looking into this.', created_at: '2026-01-01T10:00:00Z', is_admin: true },
  ],
};

describe('SupportTicketReplyDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <SupportTicketReplyDialog
        open={false}
        onOpenChange={vi.fn()}
        ticket={sampleTicket}
        replyMessage=""
        onReplyMessageChange={vi.fn()}
        onSendReply={vi.fn()}
        isSending={false}
      />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders when open with a ticket', () => {
    const { getByTestId } = wrap(
      <SupportTicketReplyDialog
        open={true}
        onOpenChange={vi.fn()}
        ticket={sampleTicket}
        replyMessage="Here is my reply"
        onReplyMessageChange={vi.fn()}
        onSendReply={vi.fn()}
        isSending={false}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('renders when open with null ticket', () => {
    const { getByTestId } = wrap(
      <SupportTicketReplyDialog
        open={true}
        onOpenChange={vi.fn()}
        ticket={null}
        replyMessage=""
        onReplyMessageChange={vi.fn()}
        onSendReply={vi.fn()}
        isSending={false}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('disables Send Reply and shows progress while isSending is true', () => {
    const onSendReply = vi.fn();
    const { getByRole } = wrap(
      <SupportTicketReplyDialog
        open={true}
        onOpenChange={vi.fn()}
        ticket={sampleTicket}
        replyMessage="Sending..."
        onReplyMessageChange={vi.fn()}
        onSendReply={onSendReply}
        isSending={true}
      />
    );
    const send = getByRole('button', { name: /send reply/i });
    expect(send).toBeDisabled();
    expect(getByRole('progressbar')).toBeTruthy();
    fireEvent.click(send);
    expect(onSendReply).not.toHaveBeenCalled();
  });

  it('shows the ticket thread, fills a quick-response template and sends the reply', () => {
    const onSendReply = vi.fn();
    const onReplyMessageChange = vi.fn();
    const { getByRole, getByText } = wrap(
      <SupportTicketReplyDialog
        open={true}
        onOpenChange={vi.fn()}
        ticket={sampleTicket}
        replyMessage="Here is my reply"
        onReplyMessageChange={onReplyMessageChange}
        onSendReply={onSendReply}
        isSending={false}
      />
    );
    expect(getByText('Cannot login')).toBeTruthy();
    expect(getByText('I cannot log into my account.')).toBeTruthy();
    expect(getByText('Support Team')).toBeTruthy();
    expect(getByText('We are looking into this.')).toBeTruthy();

    fireEvent.click(getByRole('button', { name: 'Template 3' }));
    expect(onReplyMessageChange).toHaveBeenCalledWith(
      'This has been resolved. Please let us know if you experience any further issues.',
    );

    fireEvent.click(getByRole('button', { name: /send reply/i }));
    expect(onSendReply).toHaveBeenCalledTimes(1);
  });
});
