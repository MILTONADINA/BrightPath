import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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
import { startImpersonation } from '@/lib/auth/impersonation';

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

  it('shows description about audit logging', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByText(/support.*audit purposes/i)).toBeTruthy();
  });

  it('shows warning alert', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('shows Important warning in alert', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByText('Important:')).toBeTruthy();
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

  it('renders reason textarea', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByTestId('textarea-reason')).toBeTruthy();
  });

  it('shows reason placeholder', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByPlaceholderText(/Support ticket/)).toBeTruthy();
  });

  it('shows Cancel button', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('shows Start Impersonation button', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByText('Start Impersonation')).toBeTruthy();
  });

  it('disables Start Impersonation when reason is empty', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    const buttons = screen.getAllByRole('button');
    const startBtn = buttons.find(b => b.textContent === 'Start Impersonation');
    expect(startBtn?.getAttribute('disabled')).toBeDefined();
  });

  it('enables Start Impersonation when reason is provided', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    fireEvent.change(screen.getByTestId('textarea-reason'), {
      target: { value: 'Support ticket #1234' },
    });
    const buttons = screen.getAllByRole('button');
    const startBtn = buttons.find(b => b.textContent === 'Start Impersonation');
    expect(startBtn?.getAttribute('disabled')).toBeNull();
  });

  it('calls onClose when Cancel is clicked', () => {
    const onClose = vi.fn();
    wrap(<ImpersonateUserDialog {...defaultProps} onClose={onClose} />);
    screen.getByText('Cancel').click();
    expect(onClose).toHaveBeenCalled();
  });

  it('shows audit note about session expiry', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByText(/30 minutes/)).toBeTruthy();
  });

  it('invokes the onImpersonate callback on successful impersonation', async () => {
    const reloadSpy = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, reload: reloadSpy },
    });

    (startImpersonation as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce(undefined);
    const onImpersonate = vi.fn();
    wrap(<ImpersonateUserDialog {...defaultProps} onImpersonate={onImpersonate} />);

    fireEvent.change(screen.getByTestId('textarea-reason'), {
      target: { value: 'Support ticket #1234' },
    });
    const startBtn = screen.getAllByRole('button').find(b => b.textContent === 'Start Impersonation');
    startBtn?.click();

    await waitFor(() => expect(onImpersonate).toHaveBeenCalledTimes(1));
    expect(reloadSpy).toHaveBeenCalled();

    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    });
  });
});
