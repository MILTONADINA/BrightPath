import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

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

vi.mock('@/components/ui/form', () => ({
  FormField: ({ render: renderProp, name }: { render: (args: { field: { onChange: () => void; value: string; name: string } }) => React.ReactNode; name: string; control: unknown }) =>
    renderProp({ field: { onChange: vi.fn(), value: '', name } }),
  FormItem: ({ children }: { children: React.ReactNode }) => <div data-testid={`form-item`}>{children}</div>,
  FormLabel: ({ children }: { children: React.ReactNode }) => <label>{children}</label>,
  FormControl: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  FormMessage: () => null,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ placeholder, type, ...rest }: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input placeholder={placeholder} type={type} data-testid="input" {...rest} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: { children: React.ReactNode }) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children, value }: { children: React.ReactNode; value: string }) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: { children: React.ReactNode }) => <div data-testid="select-trigger">{children}</div>,
  SelectValue: ({ placeholder }: { placeholder?: string }) => <span>{placeholder}</span>,
}));

vi.mock('@/lib/constants/roles', () => ({
  USER_ROLES: [
    { value: 'teacher', label: 'Subject Teacher' },
    { value: 'admin', label: 'Administrator / Secretary' },
    { value: 'hod', label: 'Head of Department' },
  ],
  STAFF_ROLE_OPTIONS: [
    { value: 'teacher', label: 'Subject Teacher' },
    { value: 'admin', label: 'Administrator / Secretary' },
    { value: 'hod', label: 'Head of Department' },
  ],
}));

import { AddStaffFormFields } from '@/components/staff/AddStaffFormFields';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

// Wrapper that provides a real form
function Wrapper({ departments = [], isDepartmentsLoading = false }: { departments?: Array<{ id: string; name: string; code?: string }>; isDepartmentsLoading?: boolean }) {
  const form = useForm<{ full_name: string; email: string; phone: string; role: string; department_id: string; hire_date: string }>({
    defaultValues: { full_name: '', email: '', phone: '', role: '', department_id: '', hire_date: '' },
  });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <AddStaffFormFields form={form} departments={departments} isDepartmentsLoading={isDepartmentsLoading} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('AddStaffFormFields', () => {
  it('renders without crashing', () => {
    const { container } = render(<Wrapper />);
    expect(container).toBeTruthy();
  });

  it('renders Full Name label', () => {
    render(<Wrapper />);
    expect(screen.getByText('Full Name')).toBeTruthy();
  });

  it('renders Email as a required invitation field', () => {
    render(<Wrapper />);
    expect(screen.getByPlaceholderText('john.smith@school.com')).toBeRequired();
    expect(screen.getByText('Email')).toBeTruthy();
    expect(screen.queryByText('Email (Optional)')).toBeNull();
  });

  it('renders Phone label', () => {
    render(<Wrapper />);
    expect(screen.getByText('Phone (Optional)')).toBeTruthy();
  });

  it('renders Role label', () => {
    render(<Wrapper />);
    expect(screen.getByText('Role')).toBeTruthy();
  });

  it('renders Department label', () => {
    render(<Wrapper />);
    expect(screen.getByText('Department (Optional)')).toBeTruthy();
  });

  it('renders Hire Date label', () => {
    render(<Wrapper />);
    expect(screen.getByText('Hire Date')).toBeTruthy();
  });

  it('renders role options from USER_ROLES', () => {
    render(<Wrapper />);
    expect(screen.getByText('Subject Teacher')).toBeTruthy();
    expect(screen.getByText('Administrator / Secretary')).toBeTruthy();
  });

  it('renders department items when departments provided', () => {
    render(<Wrapper departments={[{ id: 'd1', name: 'Science', code: 'SCI' }]} />);
    expect(screen.getByText(/Science/)).toBeTruthy();
  });

  it('shows no departments message when departments empty', () => {
    render(<Wrapper departments={[]} />);
    expect(screen.getByText('No departments available')).toBeTruthy();
  });

  it('shows loading placeholder when isDepartmentsLoading=true', () => {
    render(<Wrapper isDepartmentsLoading={true} />);
    expect(screen.getByText('Loading departments...')).toBeTruthy();
  });
});
