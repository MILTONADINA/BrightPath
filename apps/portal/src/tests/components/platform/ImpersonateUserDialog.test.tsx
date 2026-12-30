import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    roles: [],
    hasRole: () => false,
    isLoading: false,
  }),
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
  Dialog: ({ children, open }: any) => (open ? <div data-testid="dialog">{children}</div> : null),
  DialogContent: ({ children, ...props }: any) => (
    <div data-testid="dialog-content" {...props}>
      {children}
    </div>
  ),
  DialogHeader: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => (
    <h2 data-testid="dialog-title" {...props}>
      {children}
    </h2>
  ),
  DialogDescription: ({ children, ...props }: any) => (
    <p data-testid="dialog-desc" {...props}>
      {children}
    </p>
  ),
  DialogFooter: ({ children, ...props }: any) => (
    <div data-testid="dialog-footer" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, disabled, ...props }: any) => (
    <input
      id={id}
      value={value ?? ''}
      disabled={disabled}
      data-testid={`input-${id || 'field'}`}
      readOnly
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => (
    <label htmlFor={htmlFor} {...props}>
      {children}
    </label>
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, value, onChange, placeholder, rows, ...props }: any) => (
    <textarea
      id={id}
      value={value ?? ''}
      onChange={onChange}
      placeholder={placeholder}
      rows={rows}
      data-testid={`textarea-${id}`}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => (
    <div data-testid="alert" {...props}>
      {children}
    </div>
  ),
  AlertDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

import { ImpersonateUserDialog } from '@/components/platform/ImpersonateUserDialog';

const supportApi = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: supportApi }));

async function requestUnavailableSupport() {
  fireEvent.change(screen.getByLabelText(/Reason/), {
    target: { value: 'Investigate support request' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Start support access' }));
  return screen.findByRole('dialog', { name: 'Support access unavailable' });
}

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const defaultProps = {
  open: true,
  onClose: vi.fn(),
  targetUserId: 'user-123',
  targetUserName: 'John Kamau',
  targetTenantName: 'ABC School',
};

describe('ImpersonateUserDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    supportApi.post.mockRejectedValue({
      response: { data: { error: { code: 'RELEASE.OPERATION.DISABLED' } } },
    });
  });
  it('renders nothing when closed', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} open={false} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renders dialog when open', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByRole('dialog', { name: 'Start support access' })).toBeInTheDocument();
  });

  it('shows the support access title', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByRole('heading', { name: 'Start support access' })).toBeInTheDocument();
  });

  it('describes the supported-workflow boundary', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(
      screen.getByText(
        'Support access is time-limited, requires a reason and is audited. It ends automatically when the time runs out.'
      )
    ).toBeInTheDocument();
  });

  it('announces a retryable start failure without starting impersonation', async () => {
    supportApi.post.mockRejectedValueOnce(new Error('failed'));
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    fireEvent.change(screen.getByLabelText(/Reason/), {
      target: { value: 'Support investigation' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Start support access' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Support access could not be started. Try again.'
    );
  });

  it('states that support access is unavailable after a typed release denial', async () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    await requestUnavailableSupport();
    expect(screen.getByText('This action is not available right now.')).toBeInTheDocument();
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

  it('requires a reason before requesting the audited support workflow', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByLabelText(/Reason/)).toBeRequired();
    expect(screen.getByRole('button', { name: 'Start support access' })).toBeDisabled();
  });

  it('does not advertise a support-ticket submission placeholder', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.queryByPlaceholderText(/Support ticket/)).toBeNull();
  });

  it('shows Cancel button', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('removes the start action after a release-disabled response', async () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    await requestUnavailableSupport();
    expect(screen.queryByRole('button', { name: 'Start support access' })).toBeNull();
  });

  it('disables start while the required support reason is empty', () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    expect(screen.getByRole('button', { name: 'Start support access' })).toBeDisabled();
  });

  it('does not disclose the target after a release-disabled response', async () => {
    wrap(<ImpersonateUserDialog {...defaultProps} />);
    await requestUnavailableSupport();
    expect(screen.queryByDisplayValue('John Kamau')).toBeNull();
    expect(screen.queryByDisplayValue('ABC School')).toBeNull();
    expect(screen.getByText('This action is not available right now.')).toBeInTheDocument();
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

  it('never invokes the identity callback when support access is denied', async () => {
    const onImpersonate = vi.fn();
    wrap(<ImpersonateUserDialog {...defaultProps} onImpersonate={onImpersonate} />);
    await requestUnavailableSupport();
    expect(onImpersonate).not.toHaveBeenCalled();
    expect(supportApi.post).toHaveBeenCalledExactlyOnceWith(
      '/auth/web-session/support-elevation/start',
      {
        targetUserId: 'user-123',
        reason: 'Investigate support request',
        intent_id: expect.any(String),
      },
      { headers: { 'Idempotency-Key': expect.any(String) } }
    );
  });
});
