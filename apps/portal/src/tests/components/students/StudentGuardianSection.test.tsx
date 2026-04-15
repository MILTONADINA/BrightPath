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

vi.mock('@/lib/validations/student', () => ({
  GUARDIAN_RELATIONSHIPS: ['parent', 'mother', 'father', 'guardian', 'other'],
}));

vi.mock('@/lib/constants/people', () => ({
  GUARDIAN_TITLES: [
    { value: 'mr', label: 'Mr.' },
    { value: 'mrs', label: 'Mrs.' },
    { value: 'dr', label: 'Dr.' },
  ],
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, placeholder, 'aria-invalid': ariaInvalid, ...props }: any) => (
    <input
      data-testid={`input-${id}`}
      id={id}
      value={value ?? ''}
      onChange={onChange}
      type={type}
      placeholder={placeholder}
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
    <div data-testid="select-wrapper" data-value={value}>{children}</div>
  ),
  SelectTrigger: ({ children, id }: any) => <div id={id}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

import { StudentGuardianSection } from '@/components/students/StudentGuardianSection';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  values: {
    guardian_title: '',
    guardian_first_name: 'Jane',
    guardian_last_name: 'Doe',
    guardian_phone: '+254712345678',
    guardian_phone_secondary: '',
    guardian_email: 'jane@example.com',
    guardian_relationship: 'mother',
    guardian_occupation: 'Teacher',
    guardian_employer: 'School',
    guardian_address: '123 Main St',
  },
  handleChange: vi.fn(),
  hasError: vi.fn(() => false),
  getFieldError: vi.fn(() => undefined),
};

describe('StudentGuardianSection', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('renders Guardian Information heading', () => {
    wrap(<StudentGuardianSection {...defaultProps} />);
    expect(screen.getByText('Guardian Information')).toBeTruthy();
  });

  it('renders Title label', () => {
    wrap(<StudentGuardianSection {...defaultProps} />);
    expect(screen.getAllByText('Title').length).toBeGreaterThan(0);
  });

  it('renders First Name label', () => {
    wrap(<StudentGuardianSection {...defaultProps} />);
    expect(screen.getByText('First Name *')).toBeTruthy();
  });

  it('renders Last Name label', () => {
    wrap(<StudentGuardianSection {...defaultProps} />);
    expect(screen.getByText('Last Name *')).toBeTruthy();
  });

  it('renders Primary Phone label', () => {
    wrap(<StudentGuardianSection {...defaultProps} />);
    expect(screen.getByText('Primary Phone *')).toBeTruthy();
  });

  it('renders Secondary Phone label', () => {
    wrap(<StudentGuardianSection {...defaultProps} />);
    expect(screen.getByText('Secondary Phone')).toBeTruthy();
  });

  it('renders Email label', () => {
    wrap(<StudentGuardianSection {...defaultProps} />);
    expect(screen.getByText('Email')).toBeTruthy();
  });

  it('renders Relationship label', () => {
    wrap(<StudentGuardianSection {...defaultProps} />);
    expect(screen.getByText('Relationship *')).toBeTruthy();
  });

  it('renders Occupation label', () => {
    wrap(<StudentGuardianSection {...defaultProps} />);
    expect(screen.getByText('Occupation')).toBeTruthy();
  });

  it('renders Employer label', () => {
    wrap(<StudentGuardianSection {...defaultProps} />);
    expect(screen.getByText('Employer')).toBeTruthy();
  });

  it('renders Address label', () => {
    wrap(<StudentGuardianSection {...defaultProps} />);
    expect(screen.getByText('Address')).toBeTruthy();
  });

  it('renders first name input with value', () => {
    wrap(<StudentGuardianSection {...defaultProps} />);
    const input = screen.getByTestId('input-guardian_first_name') as HTMLInputElement;
    expect(input.value).toBe('Jane');
  });

  it('renders last name input with value', () => {
    wrap(<StudentGuardianSection {...defaultProps} />);
    const input = screen.getByTestId('input-guardian_last_name') as HTMLInputElement;
    expect(input.value).toBe('Doe');
  });

  it('renders phone input with value', () => {
    wrap(<StudentGuardianSection {...defaultProps} />);
    const input = screen.getByTestId('input-guardian_phone') as HTMLInputElement;
    expect(input.value).toBe('+254712345678');
  });

  it('calls handleChange when first name changes', () => {
    const handleChange = vi.fn();
    wrap(<StudentGuardianSection {...defaultProps} handleChange={handleChange} />);
    fireEvent.change(screen.getByTestId('input-guardian_first_name'), { target: { value: 'Mary' } });
    expect(handleChange).toHaveBeenCalledWith('guardian_first_name', 'Mary');
  });

  it('renders guardian titles as select options', () => {
    wrap(<StudentGuardianSection {...defaultProps} />);
    expect(screen.getByText('Mr.')).toBeTruthy();
    expect(screen.getByText('Mrs.')).toBeTruthy();
  });

  it('renders guardian relationship options', () => {
    wrap(<StudentGuardianSection {...defaultProps} />);
    expect(screen.getByText('Mother')).toBeTruthy();
  });

  it('renders address textarea', () => {
    wrap(<StudentGuardianSection {...defaultProps} />);
    expect(screen.getByTestId('textarea-guardian_address')).toBeTruthy();
  });
});
