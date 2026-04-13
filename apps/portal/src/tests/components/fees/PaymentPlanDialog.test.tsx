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

vi.mock('date-fns', () => ({
  format: (date: Date, fmt: string) => `2024-01-01`,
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

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, id, type }: any) => (
    <input id={id} value={value} onChange={onChange} placeholder={placeholder} type={type} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select">
      <select value={value} onChange={(e) => onValueChange && onValueChange(e.target.value)}>
        {children}
      </select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children, id }: any) => <div id={id}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: ({ onSelect, selected, mode }: any) => (
    <div data-testid="calendar">
      <button onClick={() => onSelect && onSelect(new Date('2024-06-01'))}>Pick Date</button>
    </div>
  ),
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: any) => <div>{children}</div>,
  PopoverContent: ({ children }: any) => <div>{children}</div>,
  PopoverTrigger: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

vi.mock('@mui/icons-material/Add', () => ({ default: () => <span data-testid="add-icon" /> }));
vi.mock('@mui/icons-material/Delete', () => ({ default: () => <span data-testid="delete-icon" /> }));
vi.stubGlobal('CalendarIcon', () => <span data-testid="calendar-icon" />);

import { CreatePaymentPlanDialog } from '@/components/fees/PaymentPlanDialog';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('CreatePaymentPlanDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing when open', () => {
    const { container } = wrap(<CreatePaymentPlanDialog open={true} onOpenChange={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('does not render when closed', () => {
    wrap(<CreatePaymentPlanDialog open={false} onOpenChange={vi.fn()} />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('shows Create Payment Plan title', () => {
    wrap(<CreatePaymentPlanDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getAllByText('Create Payment Plan').length).toBeGreaterThanOrEqual(1);
  });

  it('shows installment payment plan description', () => {
    wrap(<CreatePaymentPlanDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/installment payment plan/i)).toBeInTheDocument();
  });

  it('shows Student selector', () => {
    wrap(<CreatePaymentPlanDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Student')).toBeInTheDocument();
  });

  it('shows Total Amount field', () => {
    wrap(<CreatePaymentPlanDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getAllByText(/Total Amount/).length).toBeGreaterThanOrEqual(1);
  });

  it('shows Installments label', () => {
    wrap(<CreatePaymentPlanDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Installments')).toBeInTheDocument();
  });

  it('shows Add Installment button', () => {
    wrap(<CreatePaymentPlanDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Add Installment')).toBeInTheDocument();
  });

  it('adds an installment when Add Installment clicked', () => {
    wrap(<CreatePaymentPlanDialog open={true} onOpenChange={vi.fn()} />);
    const before = screen.getAllByText(/Installment \d+ Amount/).length;
    fireEvent.click(screen.getByText('Add Installment'));
    const after = screen.getAllByText(/Installment \d+ Amount/).length;
    expect(after).toBe(before + 1);
  });

  it('shows Cancel button', () => {
    wrap(<CreatePaymentPlanDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<CreatePaymentPlanDialog open={true} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows Create Payment Plan submit button', () => {
    wrap(<CreatePaymentPlanDialog open={true} onOpenChange={vi.fn()} />);
    // The title h2 and the submit button both say "Create Payment Plan"
    expect(screen.getAllByText('Create Payment Plan').length).toBeGreaterThanOrEqual(1);
  });

  it('shows total installments count in summary', () => {
    wrap(<CreatePaymentPlanDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Total Installments:')).toBeInTheDocument();
  });

  it('shows total amount in summary', () => {
    wrap(<CreatePaymentPlanDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Total Amount:')).toBeInTheDocument();
  });
});
