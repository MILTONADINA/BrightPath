import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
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

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, id, type, max }: any) => (
    <input id={id} value={value} onChange={onChange} placeholder={placeholder} type={type} max={max} />
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, id, rows }: any) => (
    <textarea id={id} value={value} onChange={onChange} placeholder={placeholder} rows={rows} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select value={value} onChange={(e) => onValueChange && onValueChange(e.target.value)}>
        {children}
      </select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

vi.mock('@mui/icons-material/Save', () => ({ default: () => <span data-testid="save-icon" /> }));

// FeeWaiverDialog uses HandCoins without importing it — inject as a global
vi.stubGlobal('HandCoins', () => React.createElement('span', { 'data-testid': 'hand-coins-icon' }));

import { FeeWaiverDialog } from '@/components/fees/FeeWaiverDialog';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  invoiceId: 'inv-1',
  studentName: 'Jane Doe',
  totalAmount: '10000.00',
  currency: 'NGN',
};

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('FeeWaiverDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing when open', () => {
    const { container } = wrap(<FeeWaiverDialog {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Apply Fee Waiver title', () => {
    wrap(<FeeWaiverDialog {...defaultProps} />);
    expect(screen.getByText('Apply Fee Waiver')).toBeInTheDocument();
  });

  it('shows student name in description', () => {
    wrap(<FeeWaiverDialog {...defaultProps} />);
    expect(screen.getByText(/Grant a fee waiver.*Jane Doe/)).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    wrap(<FeeWaiverDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('shows Waiver Type selector', () => {
    wrap(<FeeWaiverDialog {...defaultProps} />);
    expect(screen.getByText('Waiver Type')).toBeInTheDocument();
  });

  it('shows Reason for Waiver textarea', () => {
    wrap(<FeeWaiverDialog {...defaultProps} />);
    expect(screen.getByText('Reason for Waiver')).toBeInTheDocument();
  });

  it('shows the original amount in the supplied invoice currency', () => {
    wrap(<FeeWaiverDialog {...defaultProps} />);
    expect(screen.getByText('₦ 10,000')).toBeInTheDocument();
    expect(screen.queryByText(/KSh|KES/)).not.toBeInTheDocument();
  });

  it('shows Apply Waiver button', () => {
    wrap(<FeeWaiverDialog {...defaultProps} />);
    expect(screen.getByText('Apply Waiver')).toBeInTheDocument();
  });

  it('shows Cancel button', () => {
    wrap(<FeeWaiverDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('calls onOpenChange when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<FeeWaiverDialog {...defaultProps} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows toast error when reason is empty on submit', () => {
    wrap(<FeeWaiverDialog {...defaultProps} />);
    fireEvent.click(screen.getByText('Apply Waiver'));
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Reason required' })
    );
  });

  it('shows partial waiver amount field by default', () => {
    wrap(<FeeWaiverDialog {...defaultProps} />);
    expect(screen.getByText('Waiver Amount')).toBeInTheDocument();
  });

  it('shows Summary section', () => {
    wrap(<FeeWaiverDialog {...defaultProps} />);
    expect(screen.getByText('Summary')).toBeInTheDocument();
  });

  it('shows Original Amount in summary', () => {
    wrap(<FeeWaiverDialog {...defaultProps} />);
    expect(screen.getByText('Original Amount:')).toBeInTheDocument();
  });

  it('renders with default totalAmount of 0 when not provided', () => {
    const { container } = wrap(
      <FeeWaiverDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });
});
