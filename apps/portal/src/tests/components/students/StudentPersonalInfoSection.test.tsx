import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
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
  FieldError: ({ error }: any) => error ? <span role="alert">{error}</span> : null,
}));

vi.mock('@/lib/constants/people', () => ({
  GENDER_OPTIONS: [
    { value: 'male', label: 'Male' },
    { value: 'female', label: 'Female' },
    { value: 'other', label: 'Other' },
  ],
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, placeholder, maxLength, 'aria-invalid': ariaInvalid, ...props }: any) => (
    <input
      data-testid={`input-${id}`}
      id={id}
      value={value ?? ''}
      onChange={onChange}
      type={type}
      placeholder={placeholder}
      maxLength={maxLength}
      aria-invalid={ariaInvalid}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, value, onChange, placeholder, ...props }: any) => (
    <textarea data-testid={`textarea-${id}`} id={id} value={value ?? ''} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-value={value}>{children}</div>
  ),
  SelectTrigger: ({ children, id }: any) => <div id={id}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

import { StudentPersonalInfoSection } from '@/components/students/StudentPersonalInfoSection';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  values: {
    first_name: 'John',
    middle_name: 'Michael',
    last_name: 'Doe',
    preferred_name: 'Johnny',
    gender: 'male',
    date_of_birth: new Date('2010-05-15'),
    nationality: 'KE',
    national_id: 'ID-12345',
    phone: '+254712345678',
    special_needs: '',
  },
  handleChange: vi.fn(),
  hasError: vi.fn(() => false),
  getFieldError: vi.fn(() => undefined),
};

describe('StudentPersonalInfoSection', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('renders Personal Information heading', () => {
    wrap(<StudentPersonalInfoSection {...defaultProps} />);
    expect(screen.getByText('Personal Information')).toBeTruthy();
  });

  it('renders First Name label', () => {
    wrap(<StudentPersonalInfoSection {...defaultProps} />);
    expect(screen.getByText('First Name *')).toBeTruthy();
  });

  it('renders Middle Name label', () => {
    wrap(<StudentPersonalInfoSection {...defaultProps} />);
    expect(screen.getByText('Middle Name')).toBeTruthy();
  });

  it('renders Last Name label', () => {
    wrap(<StudentPersonalInfoSection {...defaultProps} />);
    expect(screen.getByText('Last Name *')).toBeTruthy();
  });

  it('renders Preferred Name label', () => {
    wrap(<StudentPersonalInfoSection {...defaultProps} />);
    expect(screen.getByText('Preferred Name')).toBeTruthy();
  });

  it('renders Gender label', () => {
    wrap(<StudentPersonalInfoSection {...defaultProps} />);
    expect(screen.getByText('Gender *')).toBeTruthy();
  });

  it('renders Date of Birth label', () => {
    wrap(<StudentPersonalInfoSection {...defaultProps} />);
    expect(screen.getByText('Date of Birth *')).toBeTruthy();
  });

  it('renders Nationality label', () => {
    wrap(<StudentPersonalInfoSection {...defaultProps} />);
    expect(screen.getByText('Nationality (Country Code)')).toBeTruthy();
  });

  it('renders National ID label', () => {
    wrap(<StudentPersonalInfoSection {...defaultProps} />);
    expect(screen.getByText('National ID')).toBeTruthy();
  });

  it('renders Phone label', () => {
    wrap(<StudentPersonalInfoSection {...defaultProps} />);
    expect(screen.getByText('Phone')).toBeTruthy();
  });

  it('renders Special Needs label', () => {
    wrap(<StudentPersonalInfoSection {...defaultProps} />);
    expect(screen.getByText('Special Needs / Accommodations')).toBeTruthy();
  });

  it('renders first name input with value', () => {
    wrap(<StudentPersonalInfoSection {...defaultProps} />);
    const input = screen.getByTestId('input-first_name') as HTMLInputElement;
    expect(input.value).toBe('John');
  });

  it('renders nationality input with value', () => {
    wrap(<StudentPersonalInfoSection {...defaultProps} />);
    const input = screen.getByTestId('input-nationality') as HTMLInputElement;
    expect(input.value).toBe('KE');
  });

  it('renders gender options', () => {
    wrap(<StudentPersonalInfoSection {...defaultProps} />);
    expect(screen.getByText('Male')).toBeTruthy();
    expect(screen.getByText('Female')).toBeTruthy();
    expect(screen.getByText('Other')).toBeTruthy();
  });

  it('renders special needs textarea', () => {
    wrap(<StudentPersonalInfoSection {...defaultProps} />);
    expect(screen.getByTestId('textarea-special_needs')).toBeTruthy();
  });

  it('calls handleChange when first name changes', () => {
    const handleChange = vi.fn();
    wrap(<StudentPersonalInfoSection {...defaultProps} handleChange={handleChange} />);
    fireEvent.change(screen.getByTestId('input-first_name'), { target: { value: 'James' } });
    expect(handleChange).toHaveBeenCalledWith('first_name', 'James');
  });

  it('calls handleChange when last name changes', () => {
    const handleChange = vi.fn();
    wrap(<StudentPersonalInfoSection {...defaultProps} handleChange={handleChange} />);
    fireEvent.change(screen.getByTestId('input-last_name'), { target: { value: 'Smith' } });
    expect(handleChange).toHaveBeenCalledWith('last_name', 'Smith');
  });

  it('nationality input has maxLength of 2', () => {
    wrap(<StudentPersonalInfoSection {...defaultProps} />);
    const input = screen.getByTestId('input-nationality') as HTMLInputElement;
    expect(input.maxLength).toBe(2);
  });
});
