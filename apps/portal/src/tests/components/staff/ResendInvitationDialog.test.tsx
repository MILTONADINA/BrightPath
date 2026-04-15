import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    post: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

vi.mock('date-fns', () => ({
  format: (_date: Date, _fmt: string) => 'January 1, 2025',
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: React.ReactNode; open: boolean }) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  DialogFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button onClick={onClick} disabled={disabled}>{children}</button>
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: { children: React.ReactNode }) => <div role="alert">{children}</div>,
  AlertDescription: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));

vi.mock('@mui/icons-material/Error', () => ({ default: () => <span>ErrorIcon</span> }));
vi.mock('@mui/icons-material/Mail', () => ({ default: () => <span>MailIcon</span> }));
vi.mock('@mui/icons-material/Refresh', () => ({ default: () => <span>RefreshIcon</span> }));

import { ResendInvitationDialog } from '@/components/staff/ResendInvitationDialog';

const FUTURE_DATE = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const PAST_DATE = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('ResendInvitationDialog', () => {
  it('renders nothing when open=false', () => {
    const { container } = wrap(
      <ResendInvitationDialog open={false} onClose={vi.fn()} invitationId="inv1" email="test@example.com" fullName="John Doe" expiresAt={FUTURE_DATE} />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open=true', () => {
    wrap(
      <ResendInvitationDialog open={true} onClose={vi.fn()} invitationId="inv1" email="test@example.com" fullName="John Doe" expiresAt={FUTURE_DATE} />
    );
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows "Resend Invitation" title', () => {
    wrap(
      <ResendInvitationDialog open={true} onClose={vi.fn()} invitationId="inv1" email="test@example.com" fullName="John Doe" expiresAt={FUTURE_DATE} />
    );
    expect(screen.getByRole('heading', { name: /Resend Invitation/i })).toBeTruthy();
  });

  it('shows the recipient name and email in description', () => {
    wrap(
      <ResendInvitationDialog open={true} onClose={vi.fn()} invitationId="inv1" email="test@example.com" fullName="John Doe" expiresAt={FUTURE_DATE} />
    );
    expect(screen.getByText(/John Doe/)).toBeTruthy();
    expect(screen.getByText(/test@example.com/)).toBeTruthy();
  });

  it('does not show expired alert when invitation is not expired', () => {
    wrap(
      <ResendInvitationDialog open={true} onClose={vi.fn()} invitationId="inv1" email="test@example.com" fullName="John Doe" expiresAt={FUTURE_DATE} />
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows expired alert when invitation is expired', () => {
    wrap(
      <ResendInvitationDialog open={true} onClose={vi.fn()} invitationId="inv1" email="test@example.com" fullName="John Doe" expiresAt={PAST_DATE} />
    );
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('shows list of what the new invitation will include', () => {
    wrap(
      <ResendInvitationDialog open={true} onClose={vi.fn()} invitationId="inv1" email="test@example.com" fullName="John Doe" expiresAt={FUTURE_DATE} />
    );
    expect(screen.getByText('New temporary password')).toBeTruthy();
    expect(screen.getByText('7-day expiry period')).toBeTruthy();
    expect(screen.getByText('Link to accept invitation')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(
      <ResendInvitationDialog open={true} onClose={vi.fn()} invitationId="inv1" email="test@example.com" fullName="John Doe" expiresAt={FUTURE_DATE} />
    );
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('renders Resend Invitation button', () => {
    wrap(
      <ResendInvitationDialog open={true} onClose={vi.fn()} invitationId="inv1" email="test@example.com" fullName="John Doe" expiresAt={FUTURE_DATE} />
    );
    const buttons = screen.getAllByText('Resend Invitation');
    // At least one instance (button text)
    expect(buttons.length).toBeGreaterThanOrEqual(1);
  });

  it('calls onClose when Cancel is clicked', () => {
    const onClose = vi.fn();
    wrap(
      <ResendInvitationDialog open={true} onClose={onClose} invitationId="inv1" email="test@example.com" fullName="John Doe" expiresAt={FUTURE_DATE} />
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
