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
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    roles: [],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
  },
}));

const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

vi.mock('@/lib/services/edgeFunctionService', () => ({
  invokeEdgeFunction: vi.fn(),
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    post: vi.fn().mockResolvedValue({
      data: {
        success: true,
        status: 'sent',
        message: 'tagged-provider-accepted',
      },
    }),
  },
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => (open ? <div data-testid="dialog">{children}</div> : null),
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/radio-group', () => ({
  RadioGroup: ({ children, value, onValueChange }: any) => (
    <fieldset
      data-testid="radio-group"
      data-value={value}
      onChange={(event: any) => onValueChange(event.target.value)}
    >
      {children}
    </fieldset>
  ),
  RadioGroupItem: ({ value, id }: any) => <input type="radio" value={value} id={id} />,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
  CircularProgress: () => <span data-testid="spinner" />,
}));

vi.mock('@mui/icons-material/Mail', () => ({
  default: () => <span data-testid="mail-icon" />,
}));

import { SendInvoiceReminder } from '@/components/fees/SendInvoiceReminder';
import { invokeEdgeFunction } from '@/lib/services/edgeFunctionService';
import { backendApi } from '@/lib/backend-api';

const backendPost = vi.mocked(backendApi.post);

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
  balance: '5000.00',
  currency: 'NGN',
};

const openAndSubmit = (channelLabel?: 'WhatsApp' | 'Email') => {
  fireEvent.click(screen.getByText('Send Reminder'));
  if (channelLabel) fireEvent.click(screen.getByLabelText(channelLabel));
  fireEvent.click(screen.getAllByText('Send Reminder').slice(-1)[0]);
};

describe('SendInvoiceReminder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    backendPost.mockResolvedValue({
      data: {
        success: true,
        status: 'sent',
        message: 'tagged-provider-accepted',
      },
    });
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
    expect(screen.getByText(/₦ 5,000/)).toBeInTheDocument();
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

  it('routes an SMS reminder through the tenant-scoped payment-reminder business endpoint', async () => {
    wrap(<SendInvoiceReminder {...defaultProps} />);
    openAndSubmit();

    await waitFor(() => {
      expect(backendPost).toHaveBeenCalledTimes(1);
    });
    expect(backendPost).toHaveBeenCalledWith(
      '/finance/invoices/inv-1/send-reminder',
      { channel: 'sms' },
      {
        headers: {
          'x-idempotency-key': expect.stringMatching(/^invoice-reminder:inv-1:sms:[0-9a-f-]+$/),
        },
      }
    );
    expect(mockToast).toHaveBeenCalledTimes(1);
    expect(mockToast).toHaveBeenCalledWith({
      title: 'Reminder sent',
      description: 'Invoice reminder delivered via SMS.',
    });
  });

  it('routes WhatsApp through the same business endpoint with invoice context', async () => {
    wrap(<SendInvoiceReminder {...defaultProps} />);
    openAndSubmit('WhatsApp');

    await waitFor(() => {
      expect(backendPost).toHaveBeenCalledWith(
        '/finance/invoices/inv-1/send-reminder',
        { channel: 'whatsapp' },
        {
          headers: {
            'x-idempotency-key': expect.stringMatching(
              /^invoice-reminder:inv-1:whatsapp:[0-9a-f-]+$/
            ),
          },
        }
      );
    });
    expect(backendPost).toHaveBeenCalledTimes(1);
  });

  it('routes email through the business endpoint instead of a client recipient relay', async () => {
    wrap(<SendInvoiceReminder {...defaultProps} />);
    openAndSubmit('Email');

    await waitFor(() => {
      expect(backendPost).toHaveBeenCalledWith(
        '/finance/invoices/inv-1/send-reminder',
        { channel: 'email' },
        {
          headers: {
            'x-idempotency-key': expect.stringMatching(/^invoice-reminder:inv-1:email:[0-9a-f-]+$/),
          },
        }
      );
    });
    expect(backendPost).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['SMS', undefined],
    ['WhatsApp', 'WhatsApp' as const],
  ])('ordinary tenant UI never invokes a raw provider relay for %s', async (_name, label) => {
    wrap(<SendInvoiceReminder {...defaultProps} />);
    openAndSubmit(label);

    await waitFor(() => expect(backendPost).toHaveBeenCalledTimes(1));
    expect(invokeEdgeFunction).not.toHaveBeenCalled();
    expect(backendPost.mock.calls.map(([path]) => path)).toEqual([
      '/finance/invoices/inv-1/send-reminder',
    ]);
  });

  it('shows the tagged provider failure and never fabricates a success toast', async () => {
    backendPost.mockResolvedValueOnce({
      data: {
        success: false,
        message: 'tagged-provider-rejected-recipient',
      },
    });
    wrap(<SendInvoiceReminder {...defaultProps} />);
    openAndSubmit();

    await waitFor(() => {
      expect(mockToast).toHaveBeenCalledWith({
        title: 'Error',
        description: 'tagged-provider-rejected-recipient',
        variant: 'destructive',
      });
    });
    expect(mockToast).toHaveBeenCalledTimes(1);
    expect(mockToast).not.toHaveBeenCalledWith(expect.objectContaining({ title: 'Reminder sent' }));
    expect(screen.getByTestId('dialog')).toBeInTheDocument();
  });

  it('reuses one logical dispatch key after an ambiguous response loss', async () => {
    backendPost
      .mockRejectedValueOnce(new Error('response lost after dispatch'))
      .mockResolvedValueOnce({
        data: { success: true, status: 'sent', message: 'accepted replay' },
      });
    wrap(<SendInvoiceReminder {...defaultProps} />);
    openAndSubmit();

    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Error',
          description: 'response lost after dispatch',
        })
      )
    );
    await waitFor(() =>
      expect(screen.getAllByText('Send Reminder').slice(-1)[0]).not.toBeDisabled()
    );
    fireEvent.click(screen.getAllByText('Send Reminder').slice(-1)[0]);
    await waitFor(() => expect(backendPost).toHaveBeenCalledTimes(2));

    const keys = backendPost.mock.calls.map(
      (call) => (call[2] as { headers: Record<string, string> }).headers['x-idempotency-key']
    );
    expect(keys[0]).toMatch(/^invoice-reminder:inv-1:sms:[0-9a-f-]+$/);
    expect(keys[1]).toBe(keys[0]);
  });
});
