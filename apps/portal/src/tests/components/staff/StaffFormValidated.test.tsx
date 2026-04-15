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

vi.mock('@/hooks/useValidatedForm', () => ({
  useValidatedForm: ({ onSubmit, initialValues }: any) => ({
    values: initialValues || {},
    handleSubmit: (e: any) => { e?.preventDefault?.(); onSubmit({} as any); },
    handleChange: vi.fn(),
    hasError: () => false,
    getFieldError: () => undefined,
    isSubmitting: false,
  }),
  FieldError: ({ error }: any) => error ? <span data-testid="field-error">{error}</span> : null,
}));

vi.mock('@/lib/validations/staff', () => ({
  staffSchema: {},
}));

vi.mock('@/lib/constants/roles', () => ({
  USER_ROLES: [
    { value: 'teacher', label: 'Teacher' },
    { value: 'admin', label: 'Administrator' },
    { value: 'principal', label: 'Principal' },
  ],
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, type, disabled, onClick, ...props }: any) => (
    <button type={type} disabled={disabled} onClick={onClick} data-testid="button" {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, placeholder, ...props }: any) => (
    <input
      data-testid={`input-${id || type || 'field'}`}
      id={id}
      value={value ?? ''}
      onChange={onChange}
      type={type}
      placeholder={placeholder}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => (
    <label htmlFor={htmlFor} {...props}>{children}</label>
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>{children}</div>
  ),
  SelectTrigger: ({ children, id, ...props }: any) => <div id={id} data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

import { StaffFormValidated } from '@/components/staff/StaffFormValidated';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockDepartments = [
  { id: 'dept-1', name: 'Mathematics' },
  { id: 'dept-2', name: 'Science' },
];

describe('StaffFormValidated', () => {
  it('renders the form', () => {
    const { container } = wrap(
      <StaffFormValidated onSubmit={vi.fn()} departments={mockDepartments} />
    );
    expect(container.querySelector('form')).toBeTruthy();
  });

  it('renders Full name label', () => {
    wrap(<StaffFormValidated onSubmit={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByText('Full name *')).toBeTruthy();
  });

  it('renders Email label', () => {
    wrap(<StaffFormValidated onSubmit={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByText('Email *')).toBeTruthy();
  });

  it('renders Phone label', () => {
    wrap(<StaffFormValidated onSubmit={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByText('Phone *')).toBeTruthy();
  });

  it('renders Department label', () => {
    wrap(<StaffFormValidated onSubmit={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByText('Department *')).toBeTruthy();
  });

  it('renders Hire Date label', () => {
    wrap(<StaffFormValidated onSubmit={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByText('Hire Date *')).toBeTruthy();
  });

  it('renders Date of Birth label', () => {
    wrap(<StaffFormValidated onSubmit={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByText('Date of Birth')).toBeTruthy();
  });

  it('renders Role label', () => {
    wrap(<StaffFormValidated onSubmit={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByText('Role')).toBeTruthy();
  });

  it('renders submit button with default label Add Staff', () => {
    wrap(<StaffFormValidated onSubmit={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByText('Add Staff')).toBeTruthy();
  });

  it('renders submit button with custom submitLabel', () => {
    wrap(<StaffFormValidated onSubmit={vi.fn()} departments={mockDepartments} submitLabel="Save Changes" />);
    expect(screen.getByText('Save Changes')).toBeTruthy();
  });

  it('renders full_name input with email placeholder', () => {
    wrap(<StaffFormValidated onSubmit={vi.fn()} departments={mockDepartments} />);
    const input = screen.getByPlaceholderText('e.g., John Smith');
    expect(input).toBeTruthy();
  });

  it('renders email input with placeholder', () => {
    wrap(<StaffFormValidated onSubmit={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByPlaceholderText('staff@school.com')).toBeTruthy();
  });

  it('renders phone input with placeholder', () => {
    wrap(<StaffFormValidated onSubmit={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByPlaceholderText('+254712345678')).toBeTruthy();
  });

  it('renders department options from departments prop', () => {
    wrap(<StaffFormValidated onSubmit={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByText('Mathematics')).toBeTruthy();
    expect(screen.getByText('Science')).toBeTruthy();
  });

  it('renders role options from USER_ROLES', () => {
    wrap(<StaffFormValidated onSubmit={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByText('Teacher')).toBeTruthy();
    expect(screen.getByText('Administrator')).toBeTruthy();
  });

  it('calls onSubmit when form is submitted', () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    wrap(<StaffFormValidated onSubmit={onSubmit} departments={mockDepartments} />);
    const { container } = render(
      <QueryClientProvider client={qc}><MemoryRouter>
        <StaffFormValidated onSubmit={onSubmit} departments={mockDepartments} />
      </MemoryRouter></QueryClientProvider>
    );
    const form = container.querySelector('form');
    if (form) fireEvent.submit(form);
    expect(onSubmit).toHaveBeenCalled();
  });

  it('submit button is not disabled when not submitting', () => {
    wrap(<StaffFormValidated onSubmit={vi.fn()} departments={mockDepartments} />);
    const button = screen.getAllByTestId('button').find(b => b.getAttribute('type') === 'submit');
    expect(button?.hasAttribute('disabled')).toBe(false);
  });

  it('accepts initialValues prop', () => {
    wrap(
      <StaffFormValidated
        onSubmit={vi.fn()}
        departments={mockDepartments}
        initialValues={{ full_name: 'Jane Doe', email: 'jane@school.com' }}
      />
    );
    expect(screen.getByText('Add Staff')).toBeTruthy();
  });
});
