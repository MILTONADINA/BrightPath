import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test Admin' },
    user: { id: 'u1' },
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    put: vi.fn().mockResolvedValue({ data: {} }),
    post: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div data-testid="dialog-header">{children}</div>,
  DialogTitle: ({ children }: any) => <h2 data-testid="dialog-title">{children}</h2>,
  DialogDescription: ({ children }: any) => <p data-testid="dialog-description">{children}</p>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, value, onChange, placeholder, rows, ...props }: any) => (
    <textarea data-testid="textarea" id={id} value={value} onChange={onChange} placeholder={placeholder} rows={rows} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label data-testid="label" htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant, ...props }: any) => <div data-testid="alert" data-variant={variant} {...props}>{children}</div>,
  AlertDescription: ({ children }: any) => <div data-testid="alert-description">{children}</div>,
}));

import { SuspendSchoolDialog } from '@/components/owner/SuspendSchoolDialog';
import { backendApi } from '@/lib/backend-api';

const putMock = backendApi.put as unknown as ReturnType<typeof vi.fn>;
const postMock = backendApi.post as unknown as ReturnType<typeof vi.fn>;

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const suspendProps = {
  open: true,
  onClose: vi.fn(),
  schoolId: 'school-123',
  schoolName: 'Westside High School',
  isSuspended: false,
};

const reactivateProps = {
  ...suspendProps,
  isSuspended: true,
};

describe('SuspendSchoolDialog', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders nothing when open is false', () => {
    const { container } = wrap(<SuspendSchoolDialog {...suspendProps} open={false} />);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open is true', () => {
    wrap(<SuspendSchoolDialog {...suspendProps} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Suspend School title when not suspended', () => {
    wrap(<SuspendSchoolDialog {...suspendProps} />);
    const matches = screen.getAllByText('Suspend School');
    expect(matches.length).toBeGreaterThan(0);
  });

  it('shows Reactivate School title when already suspended', () => {
    wrap(<SuspendSchoolDialog {...reactivateProps} />);
    expect(screen.getByText('Reactivate School')).toBeTruthy();
  });

  it('shows school name in dialog description for suspension', () => {
    wrap(<SuspendSchoolDialog {...suspendProps} />);
    expect(screen.getByText(/Westside High School/)).toBeTruthy();
  });

  it('shows warning alert when suspending', () => {
    wrap(<SuspendSchoolDialog {...suspendProps} />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('does not show warning alert when reactivating', () => {
    wrap(<SuspendSchoolDialog {...reactivateProps} />);
    expect(screen.queryByTestId('alert')).toBeNull();
  });

  it('shows reason textarea when suspending', () => {
    wrap(<SuspendSchoolDialog {...suspendProps} />);
    expect(screen.getByTestId('textarea')).toBeTruthy();
  });

  it('does not show reason textarea when reactivating', () => {
    wrap(<SuspendSchoolDialog {...reactivateProps} />);
    expect(screen.queryByTestId('textarea')).toBeNull();
  });

  it('shows reason label when suspending', () => {
    wrap(<SuspendSchoolDialog {...suspendProps} />);
    expect(screen.getByText(/Reason for Suspension/)).toBeTruthy();
  });

  it('shows Cancel button', () => {
    wrap(<SuspendSchoolDialog {...suspendProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('shows Suspend School action button when not suspended', () => {
    wrap(<SuspendSchoolDialog {...suspendProps} />);
    const matches = screen.getAllByText('Suspend School');
    expect(matches.length).toBeGreaterThan(0);
  });

  it('shows Reactivate action button when suspended', () => {
    wrap(<SuspendSchoolDialog {...reactivateProps} />);
    expect(screen.getByText('Reactivate')).toBeTruthy();
  });

  it('Suspend School button is disabled when reason is empty', () => {
    wrap(<SuspendSchoolDialog {...suspendProps} />);
    const buttons = screen.getAllByTestId('button');
    const suspendBtn = buttons.find(b => b.textContent?.includes('Suspend School'));
    expect(suspendBtn?.getAttribute('disabled')).not.toBeNull();
  });

  it('shows warning about all users being unable to access system', () => {
    wrap(<SuspendSchoolDialog {...suspendProps} />);
    const matches = screen.getAllByText(/prevent all users from accessing the system/);
    expect(matches.length).toBeGreaterThan(0);
  });

  it('PUTs only SuspendSchoolDto-whitelisted fields (no top-level suspended_at)', async () => {
    wrap(<SuspendSchoolDialog {...suspendProps} />);
    fireEvent.change(screen.getByTestId('textarea'), { target: { value: 'Non-payment' } });
    const buttons = screen.getAllByTestId('button');
    fireEvent.click(buttons.find(b => b.textContent?.includes('Suspend School'))!);

    await waitFor(() => expect(putMock).toHaveBeenCalledTimes(1));
    const [url, body] = putMock.mock.calls[0];
    expect(url).toBe('/organization/schools/school-123');
    expect(Object.keys(body).sort()).toEqual(['active', 'metadata']);
    expect(body).not.toHaveProperty('suspended_at');
    // R79: suspending a currently-active school (isSuspended=false) must set
    // active=false. (Was inverted: the dialog sent active=true and never suspended.)
    expect(body.active).toBe(false);
    // The timestamp lives inside metadata, which the service merges.
    expect(body.metadata.suspended_at).toBeTruthy();
    expect(body.metadata.suspension_reason).toBe('Non-payment');
  });

  it('POSTs audit log without tenant_id/user_id (controller derives from JWT)', async () => {
    wrap(<SuspendSchoolDialog {...suspendProps} />);
    fireEvent.change(screen.getByTestId('textarea'), { target: { value: 'Policy violation' } });
    const buttons = screen.getAllByTestId('button');
    fireEvent.click(buttons.find(b => b.textContent?.includes('Suspend School'))!);

    await waitFor(() => expect(postMock).toHaveBeenCalledTimes(1));
    const [url, body] = postMock.mock.calls[0];
    expect(url).toBe('/audit-logs');
    expect(Object.keys(body).sort()).toEqual([
      'action',
      'entity_id',
      'entity_type',
      'metadata',
    ]);
    expect(body).not.toHaveProperty('tenant_id');
    expect(body).not.toHaveProperty('user_id');
    expect(body.action).toBe('suspend_school');
    expect(body.entity_id).toBe('school-123');
  });
});
