import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => true }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    put: vi.fn().mockResolvedValue({ data: {} }),
    post: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, id, rows, required }: any) => (
    <textarea id={id} value={value} onChange={onChange} placeholder={placeholder} rows={rows} required={required} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant }: any) => <div role="alert" data-variant={variant}>{children}</div>,
  AlertDescription: ({ children }: any) => <p>{children}</p>,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

vi.mock('@mui/icons-material/Warning', () => ({ default: () => <span data-testid="warning-icon" /> }));

import { VoidInvoiceDialog } from '@/components/fees/VoidInvoiceDialog';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const defaultProps = {
  open: true,
  onClose: vi.fn(),
  invoiceId: 'inv-1',
  invoiceNumber: 'INV-2024-001',
};

describe('VoidInvoiceDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing when open', () => {
    const { container } = wrap(<VoidInvoiceDialog {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('does not render when closed', () => {
    wrap(<VoidInvoiceDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('shows Void Invoice title', () => {
    wrap(<VoidInvoiceDialog {...defaultProps} />);
    expect(screen.getAllByText('Void Invoice').length).toBeGreaterThanOrEqual(1);
  });

  it('shows invoice number in description', () => {
    wrap(<VoidInvoiceDialog {...defaultProps} />);
    expect(screen.getByText(/INV-2024-001/)).toBeInTheDocument();
  });

  it('shows destructive alert', () => {
    wrap(<VoidInvoiceDialog {...defaultProps} />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('shows warning about irreversible action', () => {
    wrap(<VoidInvoiceDialog {...defaultProps} />);
    expect(screen.getByText(/cannot be undone/i)).toBeInTheDocument();
  });

  it('shows Reason for Voiding textarea', () => {
    wrap(<VoidInvoiceDialog {...defaultProps} />);
    expect(screen.getByText(/Reason for Voiding/)).toBeInTheDocument();
  });

  it('shows textarea for reason', () => {
    wrap(<VoidInvoiceDialog {...defaultProps} />);
    expect(screen.getByRole('textbox')).toBeInTheDocument();
  });

  it('shows Cancel button', () => {
    wrap(<VoidInvoiceDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('calls onClose when Cancel clicked', () => {
    const onClose = vi.fn();
    wrap(<VoidInvoiceDialog {...defaultProps} onClose={onClose} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows Void Invoice submit button', () => {
    wrap(<VoidInvoiceDialog {...defaultProps} />);
    expect(screen.getAllByText('Void Invoice').length).toBeGreaterThanOrEqual(1);
  });

  it('Void Invoice button is disabled when reason is empty', () => {
    wrap(<VoidInvoiceDialog {...defaultProps} />);
    const voidButtons = screen.getAllByText('Void Invoice');
    const voidButton = voidButtons[voidButtons.length - 1].closest('button');
    expect(voidButton).toBeDisabled();
  });

  it('submit button is disabled so toast not called when reason is empty', () => {
    wrap(<VoidInvoiceDialog {...defaultProps} />);
    const voidButtons = screen.getAllByText('Void Invoice');
    const submitBtn = voidButtons[voidButtons.length - 1].closest('button');
    // Button is disabled when reason is empty — cannot trigger toast
    expect(submitBtn).toBeDisabled();
  });

  it('Void Invoice button becomes enabled when reason entered', () => {
    wrap(<VoidInvoiceDialog {...defaultProps} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Duplicate invoice' } });
    const voidButtons = screen.getAllByText('Void Invoice');
    const voidButton = voidButtons[voidButtons.length - 1].closest('button');
    expect(voidButton).not.toBeDisabled();
  });

  it('shows audit log note', () => {
    wrap(<VoidInvoiceDialog {...defaultProps} />);
    expect(screen.getByText(/audit log/i)).toBeInTheDocument();
  });

  it('voids invoice then posts audit log WITHOUT server-controlled identity fields', async () => {
    const { backendApi } = await import('@/lib/backend-api');
    wrap(<VoidInvoiceDialog {...defaultProps} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Duplicate invoice' } });
    const voidButtons = screen.getAllByText('Void Invoice');
    const voidButton = voidButtons[voidButtons.length - 1].closest('button')!;
    fireEvent.click(voidButton);

    await vi.waitFor(() => expect(backendApi.post).toHaveBeenCalled());

    // Void sends metadata only — status is hard-coded server-side, so the
    // whitelisted DTO would 400 on a client-supplied `status` field.
    expect(backendApi.put).toHaveBeenCalledWith(
      '/finance/invoices/inv-1/void',
      expect.objectContaining({
        metadata: expect.objectContaining({ voided_reason: expect.any(String) }),
      }),
    );
    const putBody = (backendApi.put as any).mock.calls[0][1];
    expect(putBody).not.toHaveProperty('status');
    const [path, body] = (backendApi.post as any).mock.calls[0];
    expect(path).toBe('/audit-logs');
    // Whitelisted DTO rejects unknown keys — must NOT send tenant_id/user_id.
    expect(body).not.toHaveProperty('tenant_id');
    expect(body).not.toHaveProperty('user_id');
    expect(body).toMatchObject({
      action: 'void_invoice',
      entity_type: 'invoice',
      entity_id: 'inv-1',
    });
  });

  it('shows success toast even when the audit-log POST fails (does not mask a successful void)', async () => {
    const { backendApi } = await import('@/lib/backend-api');
    (backendApi.post as any).mockRejectedValueOnce(new Error('property tenant_id should not exist'));
    wrap(<VoidInvoiceDialog {...defaultProps} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Duplicate invoice' } });
    const voidButtons = screen.getAllByText('Void Invoice');
    const voidButton = voidButtons[voidButtons.length - 1].closest('button')!;
    fireEvent.click(voidButton);

    await vi.waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Invoice voided' }),
      ),
    );
    expect(mockToast).not.toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Error' }),
    );
  });
});
