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

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, value, onChange, placeholder, ...props }: any) => (
    <textarea
      data-testid={`textarea-${id || 'field'}`}
      id={id}
      value={value ?? ''}
      onChange={onChange}
      placeholder={placeholder}
      {...props}
    />
  ),
}));

import { StaffPersonalInfoSection } from '@/components/staff/StaffPersonalInfoSection';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultFormData = {
  full_name: 'Jane Smith',
  email: 'jane@school.com',
  phone: '+254700000001',
  date_of_birth: '1990-05-15',
  address: '123 Nairobi Street',
  emergency_contact_name: 'John Smith',
  emergency_contact_phone: '+254700000002',
};

describe('StaffPersonalInfoSection', () => {
  it('renders Personal Information heading', () => {
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByText('Personal Information')).toBeTruthy();
  });

  it('renders Emergency Contact heading', () => {
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={vi.fn()} mode="edit" />);
    expect(screen.getByText('Emergency Contact')).toBeTruthy();
  });

  it('renders Full Name label', () => {
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByText('Full Name *')).toBeTruthy();
  });

  it('renders Email label', () => {
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByText('Email *')).toBeTruthy();
  });

  it('renders Phone label', () => {
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByText('Phone')).toBeTruthy();
  });

  it('renders Date of Birth label', () => {
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByText('Date of Birth')).toBeTruthy();
  });

  it('renders Address label', () => {
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={vi.fn()} mode="edit" />);
    expect(screen.getByText('Address')).toBeTruthy();
  });

  it('renders Contact Name label', () => {
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={vi.fn()} mode="edit" />);
    expect(screen.getByText('Contact Name')).toBeTruthy();
  });

  it('renders Contact Phone label', () => {
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={vi.fn()} mode="edit" />);
    expect(screen.getByText('Contact Phone')).toBeTruthy();
  });

  it('displays full_name value in input', () => {
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={vi.fn()} />);
    const input = screen.getByTestId('input-full_name') as HTMLInputElement;
    expect(input.value).toBe('Jane Smith');
  });

  it('displays email value in input', () => {
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={vi.fn()} />);
    const input = screen.getByTestId('input-email') as HTMLInputElement;
    expect(input.value).toBe('jane@school.com');
  });

  it('displays phone value in input', () => {
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={vi.fn()} />);
    const input = screen.getByTestId('input-phone') as HTMLInputElement;
    expect(input.value).toBe('+254700000001');
  });

  it('displays address in textarea', () => {
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={vi.fn()} mode="edit" />);
    const textarea = screen.getByTestId('textarea-address') as HTMLTextAreaElement;
    expect(textarea.value).toBe('123 Nairobi Street');
  });

  it('calls onChange when full_name changes', () => {
    const onChange = vi.fn();
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={onChange} />);
    const input = screen.getByTestId('input-full_name');
    fireEvent.change(input, { target: { value: 'New Name' } });
    expect(onChange).toHaveBeenCalledWith({ full_name: 'New Name' });
  });

  it('calls onChange when email changes', () => {
    const onChange = vi.fn();
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={onChange} />);
    const input = screen.getByTestId('input-email');
    fireEvent.change(input, { target: { value: 'new@school.com' } });
    expect(onChange).toHaveBeenCalledWith({ email: 'new@school.com' });
  });

  it('calls onChange when phone changes', () => {
    const onChange = vi.fn();
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={onChange} />);
    const input = screen.getByTestId('input-phone');
    fireEvent.change(input, { target: { value: '+254711111111' } });
    expect(onChange).toHaveBeenCalledWith({ phone: '+254711111111' });
  });

  it('calls onChange when address changes', () => {
    const onChange = vi.fn();
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={onChange} mode="edit" />);
    const textarea = screen.getByTestId('textarea-address');
    fireEvent.change(textarea, { target: { value: 'New Address' } });
    expect(onChange).toHaveBeenCalledWith({ address: 'New Address' });
  });

  it('calls onChange when emergency contact name changes', () => {
    const onChange = vi.fn();
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={onChange} mode="edit" />);
    const input = screen.getByTestId('input-emergency_contact_name');
    fireEvent.change(input, { target: { value: 'Mary Jane' } });
    expect(onChange).toHaveBeenCalledWith({ emergency_contact_name: 'Mary Jane' });
  });

  it('calls onChange when emergency contact phone changes', () => {
    const onChange = vi.fn();
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={onChange} mode="edit" />);
    const input = screen.getByTestId('input-emergency_contact_phone');
    fireEvent.change(input, { target: { value: '+254799999999' } });
    expect(onChange).toHaveBeenCalledWith({ emergency_contact_phone: '+254799999999' });
  });

  it('hides profile name and email fields in edit mode because PATCH /staff cannot persist them', () => {
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={vi.fn()} mode="edit" />);
    expect(screen.queryByTestId('input-full_name')).toBeNull();
    expect(screen.queryByTestId('input-email')).toBeNull();
  });

  it('hides edit-only address and emergency fields in create mode', () => {
    wrap(<StaffPersonalInfoSection formData={defaultFormData} onChange={vi.fn()} mode="create" />);
    expect(screen.queryByTestId('textarea-address')).toBeNull();
    expect(screen.queryByTestId('input-emergency_contact_name')).toBeNull();
  });
});
