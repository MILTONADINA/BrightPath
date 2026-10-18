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

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, placeholder, min, step, ...props }: any) => (
    <input
      data-testid={`input-${id || 'field'}`}
      id={id}
      value={value ?? ''}
      onChange={onChange}
      type={type}
      placeholder={placeholder}
      min={min}
      step={step}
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
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-testid={`select-item-${value}`} data-value={value}>{children}</div>,
}));

import { StaffEmploymentSection } from '@/components/staff/StaffEmploymentSection';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultFormData = {
  employee_id: 'EMP001',
  role: 'teacher',
  designation: 'class_teacher',
  employee_type: 'full_time' as const,
  department_id: '',
  hire_date: '2024-01-15',
  salary: '50000',
};

const mockDepartments = [
  { id: 'dept-1', name: 'Mathematics', code: 'MATH' },
  { id: 'dept-2', name: 'Science', code: 'SCI' },
];

describe('StaffEmploymentSection', () => {
  it('renders the Employment Information heading', () => {
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByText('Employment Information')).toBeTruthy();
  });

  it('renders Employee ID label and input', () => {
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByText('Employee ID *')).toBeTruthy();
    expect(screen.getByTestId('input-employee_id')).toBeTruthy();
  });

  it('displays the current employee_id value', () => {
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={vi.fn()} departments={mockDepartments} />);
    const input = screen.getByTestId('input-employee_id') as HTMLInputElement;
    expect(input.value).toBe('EMP001');
  });

  it('calls onChange when employee_id input changes', () => {
    const onChange = vi.fn();
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={onChange} departments={mockDepartments} />);
    const input = screen.getByTestId('input-employee_id');
    fireEvent.change(input, { target: { value: 'EMP999' } });
    expect(onChange).toHaveBeenCalledWith({ employee_id: 'EMP999' });
  });

  it('renders hire date input', () => {
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByTestId('input-hire_date')).toBeTruthy();
  });

  it('displays hire_date value', () => {
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={vi.fn()} departments={mockDepartments} />);
    const input = screen.getByTestId('input-hire_date') as HTMLInputElement;
    expect(input.value).toBe('2024-01-15');
  });

  it('renders salary input', () => {
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={vi.fn()} departments={mockDepartments} mode="edit" />);
    expect(screen.getByTestId('input-salary')).toBeTruthy();
  });

  it('does not render unsupported qualifications input', () => {
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={vi.fn()} departments={mockDepartments} />);
    expect(screen.queryByTestId('input-qualifications')).toBeNull();
  });

  it('does not offer the invalid support pseudo-role', () => {
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={vi.fn()} departments={mockDepartments} />);
    expect(screen.queryByTestId('select-item-support')).toBeNull();
    expect(screen.getByTestId('select-item-transport_officer')).toBeTruthy();
  });

  it('renders Role label', () => {
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByText('Role *')).toBeTruthy();
  });

  it('renders Designation label', () => {
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByText('Designation')).toBeTruthy();
  });

  it('renders Employee Type label', () => {
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByText('Employee Type')).toBeTruthy();
  });

  it('renders Department label', () => {
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByText('Department (Optional)')).toBeTruthy();
  });

  it('renders Salary label with currency', () => {
    wrap(
      <StaffEmploymentSection
        formData={defaultFormData}
        onChange={vi.fn()}
        departments={mockDepartments}
        mode="edit"
        currencyCode="KES"
      />,
    );
    expect(screen.getByText('Salary (KES)')).toBeTruthy();
  });

  it('does not render an unsupported Qualifications label', () => {
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={vi.fn()} departments={mockDepartments} />);
    expect(screen.queryByText('Qualifications')).toBeNull();
  });

  it('hides immutable employee id and role controls in edit mode', () => {
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={vi.fn()} departments={mockDepartments} mode="edit" />);
    expect(screen.queryByTestId('input-employee_id')).toBeNull();
    expect(screen.queryByText('Role *')).toBeNull();
  });

  it('shows no departments message when departments is empty array', () => {
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={vi.fn()} departments={[]} />);
    expect(screen.getByText(/No departments found/)).toBeTruthy();
  });

  it('shows organization hint when departments exist', () => {
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={vi.fn()} departments={mockDepartments} />);
    expect(screen.getByText(/Assign staff to a department/)).toBeTruthy();
  });

  it('calls onChange when hire_date input changes', () => {
    const onChange = vi.fn();
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={onChange} departments={mockDepartments} />);
    const input = screen.getByTestId('input-hire_date');
    fireEvent.change(input, { target: { value: '2025-06-01' } });
    expect(onChange).toHaveBeenCalledWith({ hire_date: '2025-06-01' });
  });

  it('renders with undefined departments without crashing', () => {
    wrap(<StaffEmploymentSection formData={defaultFormData} onChange={vi.fn()} departments={undefined} />);
    expect(screen.getByText('Employment Information')).toBeTruthy();
  });
});
