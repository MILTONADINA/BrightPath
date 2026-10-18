import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/auth/impersonation', () => ({
  startImpersonation: vi.fn(() => Promise.resolve()),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <h2 data-testid="dialog-title" {...props}>{children}</h2>,
  DialogDescription: ({ children, ...props }: any) => <p data-testid="dialog-desc" {...props}>{children}</p>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, disabled, ...props }: any) => (
    <input id={id} value={value ?? ''} disabled={disabled} data-testid={`input-${id || 'field'}`} readOnly {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, value, onChange, placeholder, rows, ...props }: any) => (
    <textarea id={id} value={value ?? ''} onChange={onChange} placeholder={placeholder} rows={rows}
      data-testid={`textarea-${id}`} {...props} />
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

import { ImpersonateUserDialog } from '@/components/platform/ImpersonateUserDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  open: true,
  onClose: vi.fn(),
  targetUserId: 'user-123',
  targetUserName: 'John Kamau',
  targetTenantName: 'ABC School',
};

describe('ImpersonateUserDialog', () => {
  it('renders nothing when closed', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Impersonate User title', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByText('Impersonate User')).toBeTruthy();
  });

  it('describes the supported-workflow boundary', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByText(/before choosing a supported access workflow/i)).toBeTruthy();
  });

  it('shows warning alert', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('states that impersonation is unavailable', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByText('Impersonation unavailable:')).toBeTruthy();
  });

  it('shows target user name in input', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByDisplayValue('John Kamau')).toBeTruthy();
  });

  it('shows target tenant name when provided', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByDisplayValue('ABC School')).toBeTruthy();
  });

  it('does not show tenant field when targetTenantName is not provided', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} targetTenantName={undefined} />);
    expect(screen.queryByText('Tenant')).toBeNull();
  });

  it('falls back to userId when no userName', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} targetUserName={undefined} />);
    expect(screen.getByDisplayValue('user-123')).toBeTruthy();
  });

  it('does not collect a reason for a workflow that cannot run', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.queryByTestId('textarea-reason')).toBeNull();
  });

  it('does not advertise a support-ticket submission placeholder', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.queryByPlaceholderText(/Support ticket/)).toBeNull();
  });

  it('shows Cancel button', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('labels the disabled action unavailable', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByText('Start Impersonation (Unavailable)')).toBeTruthy();
  });

  it('always disables Start Impersonation', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByText('Start Impersonation (Unavailable)')).toHaveProperty('disabled', true);
  });

  it('explains that a target-scoped dual-identity credential is absent', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByText(/does not yet issue a target-scoped credential/)).toBeTruthy();
  });

  it('calls onClose when Cancel is clicked', () => {
    const onClose = vi.fn();
    wrap(<ImpersonateUserDialog {...defaultProps} onClose={onClose} />);
    screen.getByText('Cancel').click();
    expect(onClose).toHaveBeenCalled();
  });

  it('does not fabricate a 30-minute session guarantee', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.queryByText(/30 minutes/)).toBeNull();
  });

  it('never invokes impersonation or reloads identity state', () => {
    const onImpersonate = vi.fn();
    wrap(<ImpersonateUserDialog {...defaultProps} onImpersonate={onImpersonate} />);
    screen.getByText('Start Impersonation (Unavailable)').click();
    expect(onImpersonate).not.toHaveBeenCalled();
  });
});
