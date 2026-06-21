import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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
    get: vi.fn((url: string) =>
      url === '/guardians'
        ? Promise.resolve({ data: [] })
        : Promise.resolve({
            data: { profiles: { id: 'p1', full_name: 'Test', phone: '+254700000000' } },
          })
    ),
    post: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

vi.mock('@/lib/services/edgeFunctionService', () => ({
  invokeEdgeFunction: vi.fn().mockResolvedValue({}),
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

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/radio-group', () => ({
  RadioGroup: ({ children, value, onValueChange }: any) => (
    <div data-testid="radio-group" data-value={value}>
      {children}
    </div>
  ),
  RadioGroupItem: ({ value, id }: any) => (
    <input type="radio" value={value} id={id} />
  ),
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
  CircularProgress: () => <span data-testid="spinner" />,
}));

vi.mock('@mui/icons-material/Mail', () => ({ default: () => <span data-testid="mail-icon" /> }));

import { SendInvoiceReminder } from '@/components/fees/SendInvoiceReminder';
import { invokeEdgeFunction } from '@/lib/services/edgeFunctionService';
import { backendApi } from '@/lib/backend-api';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const defaultProps = {
  invoiceId: 'inv-1',
  studentId: 'stu-1',
  invoiceNumber: 'INV-2024-001',
  balance: 5000,
};

describe('SendInvoiceReminder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<SendInvoiceReminder {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Send Reminder button', () => {
    wrap(<SendInvoiceReminder {...defaultProps} />);
    expect(screen.getByText('Send Reminder')).toBeInTheDocument();
  });

  it('opens dialog when Send Reminder button clicked', () => {
    wrap(<SendInvoiceReminder {...defaultProps} />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Send Reminder'));
    expect(screen.getByTestId('dialog')).toBeInTheDocument();
  });

  it('shows Send Invoice Reminder dialog title', () => {
    wrap(<SendInvoiceReminder {...defaultProps} />);
    fireEvent.click(screen.getByText('Send Reminder'));
    expect(screen.getByText('Send Invoice Reminder')).toBeInTheDocument();
  });

  it('shows invoice number in dialog description', () => {
    wrap(<SendInvoiceReminder {...defaultProps} />);
    fireEvent.click(screen.getByText('Send Reminder'));
    expect(screen.getByText(/INV-2024-001/)).toBeInTheDocument();
  });

  it('shows balance in description', () => {
    wrap(<SendInvoiceReminder {...defaultProps} />);
    fireEvent.click(screen.getByText('Send Reminder'));
    expect(screen.getByText(/5,000/)).toBeInTheDocument();
  });

  it('shows SMS radio option', () => {
    wrap(<SendInvoiceReminder {...defaultProps} />);
    fireEvent.click(screen.getByText('Send Reminder'));
    expect(screen.getByText('SMS')).toBeInTheDocument();
  });

  it('shows WhatsApp radio option', () => {
    wrap(<SendInvoiceReminder {...defaultProps} />);
    fireEvent.click(screen.getByText('Send Reminder'));
    expect(screen.getByText('WhatsApp')).toBeInTheDocument();
  });

  it('shows Email radio option', () => {
    wrap(<SendInvoiceReminder {...defaultProps} />);
    fireEvent.click(screen.getByText('Send Reminder'));
    expect(screen.getByText('Email')).toBeInTheDocument();
  });

  it('shows Cancel button in dialog', () => {
    wrap(<SendInvoiceReminder {...defaultProps} />);
    fireEvent.click(screen.getByText('Send Reminder'));
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('closes dialog when Cancel clicked', () => {
    wrap(<SendInvoiceReminder {...defaultProps} />);
    fireEvent.click(screen.getByText('Send Reminder'));
    expect(screen.getByTestId('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Cancel'));
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('shows radio group for channel selection', () => {
    wrap(<SendInvoiceReminder {...defaultProps} />);
    fireEvent.click(screen.getByText('Send Reminder'));
    expect(screen.getByTestId('radio-group')).toBeInTheDocument();
  });

  it('invokes send-sms with singular phone_number per recipient (not a `to` array)', async () => {
    wrap(<SendInvoiceReminder {...defaultProps} />);
    // open dialog (trigger button) then submit (dialog footer button) — default channel is SMS
    const buttons = screen.getAllByText('Send Reminder');
    fireEvent.click(buttons[0]);
    fireEvent.click(screen.getAllByText('Send Reminder').slice(-1)[0]);

    await waitFor(() => {
      expect(invokeEdgeFunction).toHaveBeenCalledWith('send-sms', {
        phone_number: '+254700000000',
        message: expect.stringContaining('INV-2024-001'),
      });
    });
    // must NOT use the wrong `to` array field that the edge function rejects with 400
    expect(invokeEdgeFunction).not.toHaveBeenCalledWith(
      'send-sms',
      expect.objectContaining({ to: expect.anything() })
    );
  });

  it('SMS success path still records invoice reminder metadata and toasts success', async () => {
    wrap(<SendInvoiceReminder {...defaultProps} />);
    const buttons = screen.getAllByText('Send Reminder');
    fireEvent.click(buttons[0]);
    fireEvent.click(screen.getAllByText('Send Reminder').slice(-1)[0]);

    await waitFor(() => {
      expect(backendApi.post).toHaveBeenCalledWith(
        '/finance/invoices/inv-1/send-reminder',
        expect.objectContaining({ channel: 'sms' })
      );
    });
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Reminder sent' })
    );
  });
});
