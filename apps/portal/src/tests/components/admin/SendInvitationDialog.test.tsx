import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

vi.mock('@/lib/api/invitations', () => ({
  createInvitation: vi.fn().mockResolvedValue({ success: true, invitation: { id: 'inv1' } }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} type={type} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, id, type, ...props }: any) => (
    <input id={id} value={value} onChange={onChange} type={type || 'text'} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>{children}</div>
  ),
  SelectTrigger: ({ children, id }: any) => <div id={id} data-testid="select-trigger">{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder || ''}</span>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

import { SendInvitationDialog } from '@/components/admin/SendInvitationDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SendInvitationDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <SendInvitationDialog open={false} onOpenChange={vi.fn()} />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open', () => {
    const { getByTestId } = wrap(
      <SendInvitationDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('renders Send User Invitation title', () => {
    const { getByText } = wrap(
      <SendInvitationDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Send User Invitation')).toBeTruthy();
  });

  it('renders Full Name input', () => {
    const { getByLabelText } = wrap(
      <SendInvitationDialog open={true} onOpenChange={vi.fn()} />
    );
    // label text includes asterisk via span child
    expect(getByLabelText(/Full Name/i)).toBeTruthy();
  });

  it('renders Email Address input', () => {
    const { getByLabelText } = wrap(
      <SendInvitationDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByLabelText(/Email Address/i)).toBeTruthy();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    const { getByText } = wrap(
      <SendInvitationDialog open={true} onOpenChange={onOpenChange} />
    );
    fireEvent.click(getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders Send Invitation button', () => {
    const { getByText } = wrap(
      <SendInvitationDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Send Invitation')).toBeTruthy();
  });
});
