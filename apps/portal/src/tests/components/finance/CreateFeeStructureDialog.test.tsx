import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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

const mockMutateAsync = vi.fn().mockResolvedValue({ id: 'fs1' });
let mockIsPending = false;
const academicYearsRead = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock('@/hooks/useFees', async () => {
  const actual = await vi.importActual('@/hooks/useFees');
  return {
    ...actual,
    useCreateFeeStructure: () => ({
      mutateAsync: mockMutateAsync,
      get isPending() { return mockIsPending; },
    }),
    useAcademicYearsDirect: () => academicYearsRead.current,
  };
});

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <button data-testid="years-error" onClick={retry}>{title}</button>,
}));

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

// Use the REAL react-hook-form useController so fireEvent.change actually
// drives RHF state (a no-op onChange could never produce a valid submit, which
// left the zod resolver rejecting and leaking an unhandled error).
vi.mock('@/components/ui/form', async () => {
  const rhf = await vi.importActual<typeof import('react-hook-form')>(
    'react-hook-form',
  );
  return {
    Form: ({ children }: any) => <div>{children}</div>,
    FormControl: ({ children }: any) => <div>{children}</div>,
    FormField: ({ render, control, name }: any) => {
      const { field } = rhf.useController({ control, name });
      return render({ field });
    },
    FormItem: ({ children }: any) => <div>{children}</div>,
    FormLabel: ({ children }: any) => <label>{children}</label>,
    FormMessage: () => null,
  };
});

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
    mockMutateAsync.mockResolvedValue({ id: 'fs1' });
    mockIsPending = false;
    academicYearsRead.current = {
      data: [{ id: 'ay1', name: '2026', is_current: true }], error: null, refetch: vi.fn(),
    };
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

  it('shows a retryable error instead of the fee form when academic years reject', () => {
    const refetch = vi.fn();
    academicYearsRead.current = { data: undefined, error: new Error('offline'), refetch };
    wrap(<CreateFeeStructureDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('years-error')).toHaveTextContent('Failed to load academic years');
    expect(screen.queryByText('Fee Name')).toBeNull();
    fireEvent.click(screen.getByTestId('years-error'));
    expect(refetch).toHaveBeenCalledTimes(1);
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
    wrap(<CreateFeeStructureDialog open={true} onOpenChange={vi.fn()} feeCurrency={{ kind: 'single', currency: 'NGN' }} />);
    expect(screen.getByText('Amount (NGN)')).toBeInTheDocument();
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

  it('disables the Create button and shows pending label while the mutation is pending', () => {
    mockIsPending = true;
    wrap(<CreateFeeStructureDialog open={true} onOpenChange={vi.fn()} />);
    const submit = screen.getByText('Creating...');
    expect(submit).toBeInTheDocument();
    expect(submit.closest('button')).toBeDisabled();
  });

  it('triggers the create mutation when a valid form is submitted', async () => {
    const onOpenChange = vi.fn();
    const { container } = wrap(
      <CreateFeeStructureDialog open={true} onOpenChange={onOpenChange} />
    );
    // Drive real RHF state for both required fields so zod validation passes.
    const nameInput = container.querySelector('input[placeholder^="e.g., Term 1 Tuition"]') as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: 'Term 1 Tuition' } });
    const amountInput = container.querySelector('input[type="number"]') as HTMLInputElement;
    fireEvent.change(amountInput, { target: { value: '1500' } });
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);

    // The create action is wired to the real mutation hook (not the dead
    // query-hook field), so a valid submit calls mutateAsync with the mapped
    // payload (frequency -> billing_frequency, resolved academic_year_id).
    await waitFor(() => expect(mockMutateAsync).toHaveBeenCalled());
    expect(mockMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        academic_year_id: 'ay1',
        name: 'Term 1 Tuition',
        // INV-MONEY-002: the typed text travels as-is. FinanceCreateFeeStructureDto
        // .amount is @IsExactMoney and 400s on a JSON number, so Number('1500')
        // here would break every create.
        amount: '1500',
        billing_frequency: 'per_term',
        is_mandatory: true,
        is_active: true,
      })
    );
  });

  it('forwards is_active=false when the Active checkbox is unchecked', async () => {
    const onOpenChange = vi.fn();
    const { container } = wrap(
      <CreateFeeStructureDialog open={true} onOpenChange={onOpenChange} />
    );
    const nameInput = container.querySelector('input[placeholder^="e.g., Term 1 Tuition"]') as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: 'Inactive Fee' } });
    const amountInput = container.querySelector('input[type="number"]') as HTMLInputElement;
    fireEvent.change(amountInput, { target: { value: '500' } });
    // Uncheck the Active checkbox (default checked) so the create intent is inactive.
    const checkbox = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    fireEvent.click(checkbox);
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);

    await waitFor(() => expect(mockMutateAsync).toHaveBeenCalled());
    expect(mockMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ is_active: false })
    );
  });
});
