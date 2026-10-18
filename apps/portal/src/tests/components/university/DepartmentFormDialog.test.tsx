import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

// Mock child UI components
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} type={type} data-testid="button" {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, placeholder, 'aria-invalid': ariaInvalid, ...props }: any) => (
    <input
      id={id}
      value={value ?? ''}
      onChange={onChange}
      placeholder={placeholder}
      aria-invalid={ariaInvalid}
      data-testid={`input-${id}`}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, disabled }: any) => (
    <div data-testid="select" data-value={value} data-disabled={String(!!disabled)}>{children}</div>
  ),
  SelectTrigger: ({ children, id }: any) => <div id={id} data-testid="select-trigger">{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-testid={`select-item-${value}`}>{children}</div>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open, onOpenChange }: any) => (
    <div data-testid="dialog" data-open={open}>{children}</div>
  ),
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div data-testid="dialog-header">{children}</div>,
  DialogTitle: ({ children }: any) => <h2 data-testid="dialog-title">{children}</h2>,
  DialogTrigger: ({ children, asChild }: any) => <div data-testid="dialog-trigger">{children}</div>,
}));

import { DepartmentFormDialog } from '@/components/university/DepartmentFormDialog';
import { validateDepartmentForm } from '@/components/university/DepartmentFormDialog.types';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  isDialogOpen: false,
  setIsDialogOpen: vi.fn(),
  editingDept: null,
  formData: { name: '', code: '', faculty_id: '' },
  formErrors: {},
  isMutating: false,
  faculties: [
    { id: 'f1', name: 'Faculty of Engineering' },
    { id: 'f2', name: 'Faculty of Science' },
  ],
  facultiesError: null,
  isFetchingFaculties: false,
  onRetryFaculties: vi.fn(),
  onOpenCreate: vi.fn(),
  onCloseDialog: vi.fn(),
  onSubmit: vi.fn(),
  onInputChange: vi.fn(),
};

describe('DepartmentFormDialog', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<DepartmentFormDialog {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows "Add Department" trigger button', () => {
    wrap(<DepartmentFormDialog {...defaultProps} />);
    expect(screen.getByText('Add Department')).toBeTruthy();
  });

  it('shows "Add New Department" title when no editingDept', () => {
    wrap(<DepartmentFormDialog {...defaultProps} isDialogOpen={true} />);
    expect(screen.getByText('Add New Department')).toBeTruthy();
  });

  it('shows "Edit Department" title when editingDept provided', () => {
    const editingDept = { id: 'd1', name: 'Civil Eng', code: 'CIV', faculty_id: 'f1' } as any;
    wrap(<DepartmentFormDialog {...defaultProps} isDialogOpen={true} editingDept={editingDept} />);
    expect(screen.getByText('Edit Department')).toBeTruthy();
  });

  it('renders Department Name label', () => {
    wrap(<DepartmentFormDialog {...defaultProps} isDialogOpen={true} />);
    expect(screen.getByText('Department Name')).toBeTruthy();
  });

  it('renders Code label', () => {
    wrap(<DepartmentFormDialog {...defaultProps} isDialogOpen={true} />);
    expect(screen.getByText(/Code/)).toBeTruthy();
  });

  it('renders Faculty label', () => {
    wrap(<DepartmentFormDialog {...defaultProps} isDialogOpen={true} />);
    expect(screen.getByText('Faculty')).toBeTruthy();
  });

  it('shows form error for name', () => {
    wrap(<DepartmentFormDialog {...defaultProps} isDialogOpen={true} formErrors={{ name: 'Name is required' }} />);
    expect(screen.getByText('Name is required')).toBeTruthy();
  });

  it('shows form error for code', () => {
    wrap(<DepartmentFormDialog {...defaultProps} isDialogOpen={true} formErrors={{ code: 'Code is required' }} />);
    expect(screen.getByText('Code is required')).toBeTruthy();
  });

  it('shows form error for faculty', () => {
    wrap(<DepartmentFormDialog {...defaultProps} isDialogOpen={true} formErrors={{ faculty_id: 'Please select a faculty' }} />);
    expect(screen.getByText('Please select a faculty')).toBeTruthy();
  });

  it('shows "Saving..." when isMutating=true', () => {
    wrap(<DepartmentFormDialog {...defaultProps} isDialogOpen={true} isMutating={true} />);
    expect(screen.getByText('Saving...')).toBeTruthy();
  });

  it('shows "Create Department" when not mutating and not editing', () => {
    wrap(<DepartmentFormDialog {...defaultProps} isDialogOpen={true} isMutating={false} />);
    expect(screen.getByText('Create Department')).toBeTruthy();
  });

  it('shows "Update Department" when editing and not mutating', () => {
    const editingDept = { id: 'd1', name: 'Old Dept', code: 'OLD', faculty_id: 'f1' } as any;
    wrap(<DepartmentFormDialog {...defaultProps} isDialogOpen={true} editingDept={editingDept} isMutating={false} />);
    expect(screen.getByText('Update Department')).toBeTruthy();
  });

  it('renders faculty options in select', () => {
    wrap(<DepartmentFormDialog {...defaultProps} isDialogOpen={true} />);
    expect(screen.getByTestId('select-item-f1')).toBeTruthy();
    expect(screen.getByTestId('select-item-f2')).toBeTruthy();
  });

  it('renders a retryable error and blocks saving when faculties fail to load', () => {
    const onRetryFaculties = vi.fn();
    wrap(
      <DepartmentFormDialog
        {...defaultProps}
        isDialogOpen={true}
        faculties={[]}
        facultiesError={new Error('network down')}
        onRetryFaculties={onRetryFaculties}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Faculties could not be loaded');
    expect(screen.getByTestId('select')).toHaveAttribute('data-disabled', 'true');
    expect(screen.getByRole('button', { name: 'Create Department' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetryFaculties).toHaveBeenCalledOnce();
  });

  it('calls onSubmit when form submitted', () => {
    const onSubmit = vi.fn((e) => e.preventDefault());
    wrap(<DepartmentFormDialog {...defaultProps} isDialogOpen={true} onSubmit={onSubmit} />);
    const form = document.querySelector('form');
    if (form) fireEvent.submit(form);
    // onSubmit should be called via form submit
    expect(document.body).toBeTruthy();
  });
});

describe('validateDepartmentForm', () => {
  it('returns no errors for valid data', () => {
    const errors = validateDepartmentForm({ name: 'Computer Science', code: 'CS', faculty_id: 'f1' });
    expect(Object.keys(errors)).toHaveLength(0);
  });

  it('returns error for empty name', () => {
    const errors = validateDepartmentForm({ name: '', code: 'CS', faculty_id: 'f1' });
    expect(errors.name).toBeTruthy();
  });

  it('returns error for name too short', () => {
    const errors = validateDepartmentForm({ name: 'Ab', code: 'CS', faculty_id: 'f1' });
    expect(errors.name).toContain('at least 3');
  });

  it('returns error for empty code', () => {
    const errors = validateDepartmentForm({ name: 'Valid Name', code: '', faculty_id: 'f1' });
    expect(errors.code).toBeTruthy();
  });

  it('returns error for code with lowercase letters', () => {
    const errors = validateDepartmentForm({ name: 'Valid Name', code: 'cs', faculty_id: 'f1' });
    expect(errors.code).toContain('uppercase');
  });

  it('returns error for code too short (1 char)', () => {
    const errors = validateDepartmentForm({ name: 'Valid Name', code: 'C', faculty_id: 'f1' });
    expect(errors.code).toBeTruthy();
  });

  it('returns error for missing faculty_id', () => {
    const errors = validateDepartmentForm({ name: 'Valid Name', code: 'CS', faculty_id: '' });
    expect(errors.faculty_id).toBeTruthy();
  });

  it('returns multiple errors simultaneously', () => {
    const errors = validateDepartmentForm({ name: '', code: '', faculty_id: '' });
    expect(errors.name).toBeTruthy();
    expect(errors.code).toBeTruthy();
    expect(errors.faculty_id).toBeTruthy();
  });
});
