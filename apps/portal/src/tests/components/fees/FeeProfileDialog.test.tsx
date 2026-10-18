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
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

const mockCreateMutateAsync = vi.fn().mockResolvedValue({});
const mockUpdateMutateAsync = vi.fn().mockResolvedValue({});
const academicYearsRead = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));

vi.mock('@/hooks/useFees', () => ({
  useCreateFeeProfile: () => ({
    mutateAsync: mockCreateMutateAsync,
    isPending: false,
  }),
  useUpdateFeeProfile: () => ({
    mutateAsync: mockUpdateMutateAsync,
    isPending: false,
  }),
  useAcademicYearsDirect: () => academicYearsRead.current,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <button data-testid="years-error" onClick={retry}>{title}</button>,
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
  Button: ({ children, onClick, disabled, type }: any) => (
    <button onClick={onClick} disabled={disabled} type={type}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, id, type, required, min, step }: any) => (
    <input id={id} value={value} onChange={onChange} placeholder={placeholder} type={type} required={required} min={min} step={step} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value} onClick={() => onValueChange && onValueChange('test')}>{children}</div>
  ),
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange, id }: any) => (
    <input type="checkbox" id={id} checked={checked} onChange={(e) => onCheckedChange && onCheckedChange(e.target.checked)} />
  ),
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

import { CreateFeeProfileDialog } from '@/components/fees/FeeProfileDialog';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  currencyCode: 'NGN',
};

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('CreateFeeProfileDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    academicYearsRead.current = {
      data: [
        { id: 'ay1', name: '2025/2026', is_current: true },
        { id: 'ay2', name: '2024/2025', is_current: false },
      ],
      error: null,
      refetch: vi.fn(),
    };
  });

  it('renders without crashing when open', () => {
    const { container } = wrap(<CreateFeeProfileDialog {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows "Create Fee Profile" title in create mode', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} />);
    expect(screen.getAllByText('Create Fee Profile').length).toBeGreaterThanOrEqual(1);
  });

  it('shows a retryable error instead of claiming no academic years on rejection', () => {
    const refetch = vi.fn();
    academicYearsRead.current = { data: undefined, error: new Error('offline'), refetch };
    wrap(<CreateFeeProfileDialog {...defaultProps} />);
    expect(screen.getByTestId('years-error')).toHaveTextContent('Failed to load academic years');
    expect(screen.queryByText(/No academic years exist yet/)).toBeNull();
    expect(screen.queryByText('Fee Name *')).toBeNull();
    fireEvent.click(screen.getByTestId('years-error'));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('shows "Edit Fee Profile" title in edit mode', () => {
    const feeProfile = {
      id: 'fp1',
      name: 'Tuition Fee',
      amount: 5000,
      academic_year_id: 'ay1',
      category: 'tuition',
      billing_frequency: 'per_term',
      is_mandatory: true,
    };
    wrap(<CreateFeeProfileDialog {...defaultProps} feeProfile={feeProfile as any} />);
    expect(screen.getByText('Edit Fee Profile')).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('shows Fee Name input', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} />);
    expect(screen.getByText('Fee Name *')).toBeInTheDocument();
  });

  it('shows Amount input', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} />);
    expect(screen.getByText('Amount (NGN) *')).toBeInTheDocument();
  });

  it('does NOT render a Description field (no such column on fee_structures)', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} />);
    expect(screen.queryByText('Description')).not.toBeInTheDocument();
  });

  it('shows is_mandatory checkbox', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} />);
    expect(screen.getByText(/Mandatory fee/)).toBeInTheDocument();
  });

  it('calls onOpenChange when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<CreateFeeProfileDialog {...defaultProps} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows "Create Fee Profile" submit button in create mode', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} />);
    // Both title and button have "Create Fee Profile" text
    expect(screen.getAllByText('Create Fee Profile').length).toBeGreaterThanOrEqual(1);
  });

  it('shows "Update Fee Profile" submit button in edit mode', () => {
    const feeProfile = {
      id: 'fp1', name: 'Transport', amount: 1000,
      academic_year_id: 'ay1', category: 'transport', billing_frequency: 'annual',
      is_mandatory: false,
    };
    wrap(<CreateFeeProfileDialog {...defaultProps} feeProfile={feeProfile as any} />);
    expect(screen.getByText('Update Fee Profile')).toBeInTheDocument();
  });

  it('shows Academic Year selector (required by backend)', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} />);
    expect(screen.getByText('Academic Year *')).toBeInTheDocument();
  });

  it('shows Category selector (required by backend)', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} />);
    expect(screen.getByText('Category *')).toBeInTheDocument();
  });

  it('shows Billing Frequency selector (required by backend)', () => {
    wrap(<CreateFeeProfileDialog {...defaultProps} />);
    expect(screen.getByText('Billing Frequency *')).toBeInTheDocument();
  });

  it('populates form fields when editing existing profile', () => {
    const feeProfile = {
      id: 'fp1', name: 'Activity Fee', amount: 2500,
      academic_year_id: 'ay1', category: 'activity', billing_frequency: 'per_term',
      is_mandatory: true,
    };
    wrap(<CreateFeeProfileDialog {...defaultProps} feeProfile={feeProfile as any} />);
    expect(screen.getByDisplayValue('Activity Fee')).toBeInTheDocument();
  });

  it('submits a payload matching CreateFeeStructureInput (no class_section_id/term_id)', async () => {
    const onOpenChange = vi.fn();
    const { container } = wrap(
      <CreateFeeProfileDialog {...defaultProps} onOpenChange={onOpenChange} />
    );
    const nameInput = container.querySelector('#name') as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: 'Lab Fee' } });
    const amountInput = container.querySelector('#amount') as HTMLInputElement;
    fireEvent.change(amountInput, { target: { value: '2500' } });

    const form = container.querySelector('form') as HTMLFormElement;
    fireEvent.submit(form);

    await Promise.resolve();

    expect(mockCreateMutateAsync).toHaveBeenCalledTimes(1);
    const payload = mockCreateMutateAsync.mock.calls[0][0];
    // Required backend fields are present...
    expect(payload).toHaveProperty('academic_year_id', 'ay1'); // current year auto-selected
    expect(payload).toHaveProperty('category', 'tuition');
    expect(payload).toHaveProperty('billing_frequency', 'per_term');
    expect(payload).toHaveProperty('name', 'Lab Fee');
    // INV-MONEY-002: amount stays the typed decimal STRING (>= 0.01). The backend
    // DTO is @IsExactMoney, which rejects a JSON number outright.
    expect(payload).toHaveProperty('amount', '2500');
    expect(typeof payload.amount).toBe('string');
    // ...and the unknown fields are gone.
    expect(payload).not.toHaveProperty('class_section_id');
    expect(payload).not.toHaveProperty('term_id');
    // ...and `description` (a phantom column the UpdateFeeStructureDto rejects).
    expect(payload).not.toHaveProperty('description');
  });

  it('does NOT POST when amount is left at the empty default (would 400 on @Min(0.01))', async () => {
    const { container } = wrap(<CreateFeeProfileDialog {...defaultProps} />);
    const nameInput = container.querySelector('#name') as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: 'Lab Fee' } });
    // amount intentionally left empty
    const form = container.querySelector('form') as HTMLFormElement;
    fireEvent.submit(form);

    await Promise.resolve();

    expect(mockCreateMutateAsync).not.toHaveBeenCalled();
  });

  it('disables the Create button until amount and academic year are valid', () => {
    const { container } = wrap(<CreateFeeProfileDialog {...defaultProps} />);
    const submitBtn = Array.from(
      container.querySelectorAll('button')
    ).find((b) => b.textContent?.includes('Create Fee Profile')) as HTMLButtonElement;
    // name blank + amount empty => disabled
    expect(submitBtn.disabled).toBe(true);

    fireEvent.change(container.querySelector('#name') as HTMLInputElement, {
      target: { value: 'Lab Fee' },
    });
    fireEvent.change(container.querySelector('#amount') as HTMLInputElement, {
      target: { value: '2500' },
    });
    expect(submitBtn.disabled).toBe(false);
  });

  it('edit payload omits `description` so PATCH /finance/fee-structures/:id does not 400', async () => {
    const feeProfile = {
      id: 'fp1', name: 'Boarding', amount: 8000,
      academic_year_id: 'ay1', category: 'boarding', billing_frequency: 'per_semester',
      is_mandatory: true,
    };
    const { container } = wrap(
      <CreateFeeProfileDialog {...defaultProps} feeProfile={feeProfile as any} />
    );

    const form = container.querySelector('form') as HTMLFormElement;
    fireEvent.submit(form);

    await Promise.resolve();

    expect(mockUpdateMutateAsync).toHaveBeenCalledTimes(1);
    const { id, data } = mockUpdateMutateAsync.mock.calls[0][0];
    expect(id).toBe('fp1');
    expect(data).not.toHaveProperty('description');
    expect(data).toHaveProperty('name', 'Boarding');
    expect(data).toHaveProperty('category', 'boarding');
  });
});
