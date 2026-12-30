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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type }: any) => (
    <button onClick={onClick} disabled={disabled} type={type} data-testid="button">{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, placeholder, 'aria-invalid': ariaInvalid }: any) => (
    <input
      id={id}
      value={value ?? ''}
      onChange={onChange}
      placeholder={placeholder}
      aria-invalid={ariaInvalid}
      data-testid={`input-${id}`}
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
  Dialog: ({ children, open }: any) => (
    <div data-testid="dialog" data-open={String(open)}>{children}</div>
  ),
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div data-testid="dialog-header">{children}</div>,
  DialogTitle: ({ children }: any) => <h2 data-testid="dialog-title">{children}</h2>,
}));

import { FacultyFormDialog } from '@/components/university/FacultyFormDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  isOpen: false,
  onClose: vi.fn(),
  editingFaculty: null,
  formData: { name: '', code: '', dean_id: '' },
  formErrors: {},
  potentialDeans: [
    { id: 'u1', first_name: 'Alice', last_name: 'Johnson' },
    { id: 'u2', first_name: 'Bob', last_name: 'Smith' },
  ],
  potentialDeansError: null,
  isFetchingPotentialDeans: false,
  onRetryPotentialDeans: vi.fn(),
  isMutating: false,
  onSubmit: vi.fn(),
  onInputChange: vi.fn(),
  onOpenCreate: vi.fn(),
};

describe('FacultyFormDialog', () => {
  it('passes the closed state through to the dialog', () => {
    const { getByTestId } = wrap(<FacultyFormDialog {...defaultProps} isOpen={false} />);
    expect(getByTestId('dialog')).toHaveAttribute('data-open', 'false');
  });

  it('shows "Add New Faculty" title when no editingFaculty', () => {
    wrap(<FacultyFormDialog {...defaultProps} isOpen={true} />);
    expect(screen.getByText('Add New Faculty')).toBeTruthy();
  });

  it('shows "Edit Faculty" title when editingFaculty provided', () => {
    const editingFaculty = { id: 'f1', name: 'Engineering' };
    wrap(<FacultyFormDialog {...defaultProps} isOpen={true} editingFaculty={editingFaculty} />);
    expect(screen.getByText('Edit Faculty')).toBeTruthy();
  });

  it('renders Faculty Name label', () => {
    wrap(<FacultyFormDialog {...defaultProps} isOpen={true} />);
    expect(screen.getByText('Faculty Name')).toBeTruthy();
  });

  it('renders Code label', () => {
    wrap(<FacultyFormDialog {...defaultProps} isOpen={true} />);
    expect(screen.getByText(/Code/)).toBeTruthy();
  });

  it('renders Dean label', () => {
    wrap(<FacultyFormDialog {...defaultProps} isOpen={true} />);
    expect(screen.getByText(/Dean/)).toBeTruthy();
  });

  it('shows name error', () => {
    wrap(<FacultyFormDialog {...defaultProps} isOpen={true} formErrors={{ name: 'Name required' }} />);
    expect(screen.getByText('Name required')).toBeTruthy();
  });

  it('shows code error', () => {
    wrap(<FacultyFormDialog {...defaultProps} isOpen={true} formErrors={{ code: 'Invalid code' }} />);
    expect(screen.getByText('Invalid code')).toBeTruthy();
  });

  it('shows "Saving..." when isMutating=true', () => {
    wrap(<FacultyFormDialog {...defaultProps} isOpen={true} isMutating={true} />);
    expect(screen.getByText('Saving...')).toBeTruthy();
  });

  it('shows "Create Faculty" when not mutating and not editing', () => {
    wrap(<FacultyFormDialog {...defaultProps} isOpen={true} isMutating={false} />);
    expect(screen.getByText('Create Faculty')).toBeTruthy();
  });

  it('shows "Update Faculty" when editing', () => {
    const editingFaculty = { id: 'f1', name: 'Engineering' };
    wrap(<FacultyFormDialog {...defaultProps} isOpen={true} editingFaculty={editingFaculty} isMutating={false} />);
    expect(screen.getByText('Update Faculty')).toBeTruthy();
  });

  it('renders dean options in select', () => {
    wrap(<FacultyFormDialog {...defaultProps} isOpen={true} />);
    expect(screen.getByTestId('select-item-u1')).toBeTruthy();
    expect(screen.getByTestId('select-item-u2')).toBeTruthy();
  });

  it('renders dean full names', () => {
    wrap(<FacultyFormDialog {...defaultProps} isOpen={true} />);
    expect(screen.getByText(/Alice.*Johnson/)).toBeTruthy();
    expect(screen.getByText(/Bob.*Smith/)).toBeTruthy();
  });

  it('renders "None" option in dean select', () => {
    wrap(<FacultyFormDialog {...defaultProps} isOpen={true} />);
    expect(screen.getByText('None')).toBeTruthy();
  });

  it('renders a retryable error and blocks saving when eligible deans fail to load', () => {
    const onRetryPotentialDeans = vi.fn();
    wrap(
      <FacultyFormDialog
        {...defaultProps}
        isOpen={true}
        potentialDeans={[]}
        potentialDeansError={new Error('network down')}
        onRetryPotentialDeans={onRetryPotentialDeans}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Eligible deans could not be loaded');
    expect(screen.getByTestId('select')).toHaveAttribute('data-disabled', 'true');
    expect(screen.getByRole('button', { name: 'Create Faculty' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetryPotentialDeans).toHaveBeenCalledOnce();
  });

  it('renders name input with formData.name', () => {
    wrap(<FacultyFormDialog {...defaultProps} isOpen={true} formData={{ name: 'Science', code: 'SCI', dean_id: '' }} />);
    const input = screen.getByTestId('input-faculty-name') as HTMLInputElement;
    expect(input.value).toBe('Science');
  });

  it('calls onInputChange when name input changes', () => {
    const onInputChange = vi.fn();
    wrap(<FacultyFormDialog {...defaultProps} isOpen={true} onInputChange={onInputChange} />);
    const input = screen.getByTestId('input-faculty-name');
    fireEvent.change(input, { target: { value: 'New Faculty' } });
    expect(onInputChange).toHaveBeenCalledWith('name', 'New Faculty');
  });
});
