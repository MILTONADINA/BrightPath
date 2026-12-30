import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@mui/material/Box', () => ({
  default: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

import { InvoiceNotificationOptions } from '@/components/fees/InvoiceNotificationOptions';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('InvoiceNotificationOptions', () => {
  const mockOnSendNotificationChange = vi.fn();
  const mockOnSendEmailChange = vi.fn();
  const mockOnSendSMSChange = vi.fn();

  const defaultProps = {
    sendNotification: false,
    onSendNotificationChange: mockOnSendNotificationChange,
    sendEmail: false,
    onSendEmailChange: mockOnSendEmailChange,
    sendSMS: false,
    onSendSMSChange: mockOnSendSMSChange,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows exactly one unchecked notification checkbox and reports true when it is ticked', () => {
    wrap(<InvoiceNotificationOptions {...defaultProps} />);
    const [only, ...rest] = screen.getAllByRole('checkbox');
    expect(rest).toHaveLength(0);
    expect(only).toHaveAccessibleName('Send Notification to Parent/Guardian');
    expect(only).not.toBeChecked();
    fireEvent.click(only);
    expect(mockOnSendNotificationChange).toHaveBeenCalledExactlyOnceWith(true);
    expect(mockOnSendEmailChange).not.toHaveBeenCalled();
    expect(mockOnSendSMSChange).not.toHaveBeenCalled();
  });

  it('shows "Send Notification to Parent/Guardian" label', () => {
    wrap(<InvoiceNotificationOptions {...defaultProps} />);
    expect(screen.getByText('Send Notification to Parent/Guardian')).toBeInTheDocument();
  });

  it('does not show email/SMS options when sendNotification is false', () => {
    wrap(<InvoiceNotificationOptions {...defaultProps} sendNotification={false} />);
    expect(screen.queryByText('Send Email')).not.toBeInTheDocument();
    expect(screen.queryByText('Send SMS')).not.toBeInTheDocument();
  });

  it('shows email and SMS options when sendNotification is true', () => {
    wrap(<InvoiceNotificationOptions {...defaultProps} sendNotification={true} />);
    expect(screen.getByText('Send Email')).toBeInTheDocument();
    expect(screen.getByText('Send SMS')).toBeInTheDocument();
  });

  it('onSendNotificationChange callback is provided and wired correctly', () => {
    // The component wires onChange -> e.target.checked. We verify the prop is passed.
    const onSendNotificationChange = vi.fn();
    wrap(<InvoiceNotificationOptions {...defaultProps} onSendNotificationChange={onSendNotificationChange} />);
    const checkbox = screen.getByRole('checkbox', { name: /Send Notification/ });
    expect(checkbox).toBeInTheDocument();
    // Simulate via fireEvent.click which toggles checked in jsdom
    fireEvent.click(checkbox);
    // onSendNotificationChange is called (click on unchecked -> true)
    expect(onSendNotificationChange).toHaveBeenCalled();
  });

  it('onSendEmailChange callback is provided and wired correctly', () => {
    const onSendEmailChange = vi.fn();
    wrap(<InvoiceNotificationOptions {...defaultProps} sendNotification={true} onSendEmailChange={onSendEmailChange} />);
    const emailCheckbox = screen.getByRole('checkbox', { name: /Send Email/ });
    fireEvent.click(emailCheckbox);
    expect(onSendEmailChange).toHaveBeenCalled();
  });

  it('onSendSMSChange callback is provided and wired correctly', () => {
    const onSendSMSChange = vi.fn();
    wrap(<InvoiceNotificationOptions {...defaultProps} sendNotification={true} onSendSMSChange={onSendSMSChange} />);
    const smsCheckbox = screen.getByRole('checkbox', { name: /Send SMS/ });
    fireEvent.click(smsCheckbox);
    expect(onSendSMSChange).toHaveBeenCalled();
  });

  it('shows the main notification checkbox as unchecked when sendNotification=false', () => {
    wrap(<InvoiceNotificationOptions {...defaultProps} sendNotification={false} />);
    const checkbox = screen.getByRole('checkbox', { name: /Send Notification/ }) as HTMLInputElement;
    expect(checkbox.checked).toBe(false);
  });

  it('shows the main notification checkbox as checked when sendNotification=true', () => {
    wrap(<InvoiceNotificationOptions {...defaultProps} sendNotification={true} />);
    const checkbox = screen.getByRole('checkbox', { name: /Send Notification/ }) as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
  });

  it('shows email checkbox as checked when sendEmail=true', () => {
    wrap(<InvoiceNotificationOptions {...defaultProps} sendNotification={true} sendEmail={true} />);
    const emailCheckbox = screen.getByRole('checkbox', { name: /Send Email/ }) as HTMLInputElement;
    expect(emailCheckbox.checked).toBe(true);
  });

  it('shows SMS checkbox as checked when sendSMS=true', () => {
    wrap(<InvoiceNotificationOptions {...defaultProps} sendNotification={true} sendSMS={true} />);
    const smsCheckbox = screen.getByRole('checkbox', { name: /Send SMS/ }) as HTMLInputElement;
    expect(smsCheckbox.checked).toBe(true);
  });

  it('hides email and SMS options when sendNotification toggled back to false', () => {
    const { rerender } = wrap(<InvoiceNotificationOptions {...defaultProps} sendNotification={true} />);
    expect(screen.getByText('Send Email')).toBeInTheDocument();
    rerender(
      <QueryClientProvider client={makeQc()}>
        <MemoryRouter>
          <InvoiceNotificationOptions {...defaultProps} sendNotification={false} />
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect(screen.queryByText('Send Email')).not.toBeInTheDocument();
  });
});
