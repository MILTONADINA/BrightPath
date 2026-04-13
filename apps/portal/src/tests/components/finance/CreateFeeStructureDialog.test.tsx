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

const mockCreateFeeStructure = vi.fn();
vi.mock('@/hooks/useFees', async () => {
  const actual = await vi.importActual('@/hooks/useFees');
  return {
    ...actual,
    useFeeStructures: () => ({
      feeStructures: [],
      isLoading: false,
      createFeeStructure: mockCreateFeeStructure,
      isCreating: false,
    }),
  };
});

vi.mock('@/lib/constants/finance', () => ({
  FEE_CATEGORIES: [
    { value: 'tuition', label: 'Tuition' },
    { value: 'boarding', label: 'Boarding' },
    { value: 'transport', label: 'Transport' },
  ],
  BILLING_FREQUENCIES: [
    { value: 'per_term', label: 'Per Term' },
    { value: 'monthly', label: 'Monthly' },
    { value: 'annual', label: 'Annual' },
  ],
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, variant }: any) => (
    <button type={type} onClick={onClick} disabled={disabled} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, id, type, placeholder, step, min }: any) => (
    <input id={id} value={value} onChange={onChange} type={type} placeholder={placeholder} step={step} min={min} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, defaultValue, value }: any) => (
    <div data-testid="select">
      <select defaultValue={defaultValue} value={value} onChange={(e) => onValueChange && onValueChange(e.target.value)}>
        {children}
      </select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange, id }: any) => (
    <input
      type="checkbox"
      id={id}
      checked={checked}
      onChange={(e) => onCheckedChange && onCheckedChange(e.target.checked)}
    />
  ),
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children }: any) => <div>{children}</div>,
  FormControl: ({ children }: any) => <div>{children}</div>,
  FormField: ({ render, control, name }: any) => {
    const field = {
      value: name === 'is_active' ? true : name === 'category' ? 'tuition' : name === 'frequency' ? 'per_term' : '',
      onChange: vi.fn(),
    };
    return render({ field });
  },
  FormItem: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormMessage: () => null,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, onSubmit, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag onSubmit={onSubmit} {...props}>{children}</Tag>;
  },
}));

import { CreateFeeStructureDialog } from '@/components/finance/CreateFeeStructureDialog';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('CreateFeeStructureDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing when open', () => {
    const { container } = wrap(
      <CreateFeeStructureDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('does not render when closed', () => {
    wrap(<CreateFeeStructureDialog open={false} onOpenChange={vi.fn()} />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('shows Create Fee Structure title', () => {
    wrap(<CreateFeeStructureDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Create Fee Structure')).toBeInTheDocument();
  });

  it('shows description', () => {
    wrap(<CreateFeeStructureDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/Define a new fee type/i)).toBeInTheDocument();
  });

  it('shows Fee Name field', () => {
    wrap(<CreateFeeStructureDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Fee Name')).toBeInTheDocument();
  });

  it('shows Amount field', () => {
    wrap(<CreateFeeStructureDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Amount')).toBeInTheDocument();
  });

  it('shows Category field', () => {
    wrap(<CreateFeeStructureDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Category')).toBeInTheDocument();
  });

  it('shows Billing Frequency field', () => {
    wrap(<CreateFeeStructureDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Billing Frequency')).toBeInTheDocument();
  });

  it('shows Active checkbox label', () => {
    wrap(<CreateFeeStructureDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/Active/)).toBeInTheDocument();
  });

  it('shows Cancel button', () => {
    wrap(<CreateFeeStructureDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<CreateFeeStructureDialog open={true} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows Create Structure button', () => {
    wrap(<CreateFeeStructureDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Create Structure')).toBeInTheDocument();
  });

  it('shows category options in select', () => {
    wrap(<CreateFeeStructureDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Tuition')).toBeInTheDocument();
  });

  it('shows frequency options in select', () => {
    wrap(<CreateFeeStructureDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Per Term')).toBeInTheDocument();
  });
});
