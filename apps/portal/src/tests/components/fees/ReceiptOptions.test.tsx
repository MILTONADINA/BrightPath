import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange, id, disabled }: any) => (
    <input
      type="checkbox"
      id={id}
      checked={checked}
      disabled={disabled}
      onChange={(e) => onCheckedChange && onCheckedChange(e.target.checked)}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

vi.mock('@mui/icons-material/Description', () => ({ default: () => <span data-testid="description-icon" /> }));
vi.mock('@mui/icons-material/Mail', () => ({ default: () => <span data-testid="mail-icon" /> }));
vi.mock('@mui/icons-material/Smartphone', () => ({ default: () => <span data-testid="smartphone-icon" /> }));

import { ReceiptOptions } from '@/components/fees/ReceiptOptions';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const defaultProps = {
  generateReceipt: false,
  onGenerateReceiptChange: vi.fn(),
  sendEmailReceipt: false,
  onSendEmailReceiptChange: vi.fn(),
  sendSMSReceipt: false,
  onSendSMSReceiptChange: vi.fn(),
  hasPhoneNumber: false,
};

describe('ReceiptOptions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<ReceiptOptions {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Generate Receipt label', () => {
    wrap(<ReceiptOptions {...defaultProps} />);
    expect(screen.getByText('Generate Receipt')).toBeInTheDocument();
  });

  it('shows generate receipt checkbox', () => {
    wrap(<ReceiptOptions {...defaultProps} />);
    expect(screen.getByRole('checkbox')).toBeInTheDocument();
  });

  it('calls onGenerateReceiptChange when generate receipt is toggled', () => {
    const onGenerateReceiptChange = vi.fn();
    wrap(<ReceiptOptions {...defaultProps} onGenerateReceiptChange={onGenerateReceiptChange} />);
    fireEvent.click(screen.getByRole('checkbox'));
    expect(onGenerateReceiptChange).toHaveBeenCalledWith(true);
  });

  it('hides email and SMS options when generateReceipt is false', () => {
    wrap(<ReceiptOptions {...defaultProps} generateReceipt={false} />);
    expect(screen.queryByText('Send Email Receipt')).not.toBeInTheDocument();
    expect(screen.queryByText('Send SMS Receipt')).not.toBeInTheDocument();
  });

  it('shows email and SMS options when generateReceipt is true', () => {
    wrap(<ReceiptOptions {...defaultProps} generateReceipt={true} />);
    expect(screen.getByText('Send Email Receipt')).toBeInTheDocument();
    expect(screen.getByText('Send SMS Receipt')).toBeInTheDocument();
  });

  it('shows phone number note when generateReceipt=true and hasPhoneNumber=false', () => {
    wrap(<ReceiptOptions {...defaultProps} generateReceipt={true} hasPhoneNumber={false} />);
    expect(screen.getByText(/Enter phone number above/i)).toBeInTheDocument();
  });

  it('does not show phone number note when hasPhoneNumber=true', () => {
    wrap(<ReceiptOptions {...defaultProps} generateReceipt={true} hasPhoneNumber={true} />);
    expect(screen.queryByText(/Enter phone number above/i)).not.toBeInTheDocument();
  });

  it('SMS checkbox is disabled when hasPhoneNumber=false', () => {
    wrap(<ReceiptOptions {...defaultProps} generateReceipt={true} hasPhoneNumber={false} />);
    const checkboxes = screen.getAllByRole('checkbox');
    const smsCheckbox = checkboxes[checkboxes.length - 1];
    expect(smsCheckbox).toBeDisabled();
  });

  it('shows email receipt as checked when sendEmailReceipt=true', () => {
    wrap(<ReceiptOptions {...defaultProps} generateReceipt={true} sendEmailReceipt={true} />);
    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes[1]).toBeChecked();
  });

  it('calls onSendEmailReceiptChange when email receipt toggled', () => {
    const onSendEmailReceiptChange = vi.fn();
    wrap(<ReceiptOptions {...defaultProps} generateReceipt={true} onSendEmailReceiptChange={onSendEmailReceiptChange} />);
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[1]);
    expect(onSendEmailReceiptChange).toHaveBeenCalled();
  });
});
