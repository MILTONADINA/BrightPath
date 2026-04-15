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
  BLOOD_GROUPS: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
  GENOTYPES: ['AA', 'AS', 'AC', 'SS', 'SC'],
}));

vi.mock('@/lib/constants/people', () => ({
  BLOOD_GROUP_OPTIONS: [
    { value: 'A+', label: 'A+' },
    { value: 'B+', label: 'B+' },
    { value: 'O+', label: 'O+' },
  ],
  GENOTYPE_OPTIONS: [
    { value: 'AA', label: 'AA' },
    { value: 'AS', label: 'AS' },
    { value: 'SS', label: 'SS' },
  ],
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, placeholder, 'aria-invalid': ariaInvalid, ...props }: any) => (
    <input
      data-testid={`input-${id}`}
      id={id}
      value={value ?? ''}
      onChange={onChange}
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
    <div data-value={value}>{children}</div>
  ),
  SelectTrigger: ({ children, id }: any) => <div id={id}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

import { StudentMedicalSection } from '@/components/students/StudentMedicalSection';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  values: {
    blood_group: 'A+',
    genotype: 'AA',
    emergency_medical_contact: 'Dr. Smith +254700000001',
    known_allergies: 'Peanuts',
    current_medications: 'None',
    medical_conditions: 'Asthma',
    disabilities: 'None',
    insurance_provider: 'AAR',
    insurance_policy_number: 'POL-001',
    special_dietary_requirements: 'Vegetarian',
  },
  handleChange: vi.fn(),
  hasError: vi.fn(() => false),
  getFieldError: vi.fn(() => undefined),
};

describe('StudentMedicalSection', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('renders Medical Information heading', () => {
    wrap(<StudentMedicalSection {...defaultProps} />);
    expect(screen.getByText('Medical Information')).toBeTruthy();
  });

  it('renders Blood Group label', () => {
    wrap(<StudentMedicalSection {...defaultProps} />);
    expect(screen.getByText('Blood Group')).toBeTruthy();
  });

  it('renders Genotype label', () => {
    wrap(<StudentMedicalSection {...defaultProps} />);
    expect(screen.getByText('Genotype')).toBeTruthy();
  });

  it('renders Emergency Medical Contact label', () => {
    wrap(<StudentMedicalSection {...defaultProps} />);
    expect(screen.getByText('Emergency Medical Contact')).toBeTruthy();
  });

  it('renders Known Allergies label', () => {
    wrap(<StudentMedicalSection {...defaultProps} />);
    expect(screen.getByText('Known Allergies')).toBeTruthy();
  });

  it('renders Current Medications label', () => {
    wrap(<StudentMedicalSection {...defaultProps} />);
    expect(screen.getByText('Current Medications')).toBeTruthy();
  });

  it('renders Medical Conditions label', () => {
    wrap(<StudentMedicalSection {...defaultProps} />);
    expect(screen.getByText('Medical Conditions')).toBeTruthy();
  });

  it('renders Disabilities label', () => {
    wrap(<StudentMedicalSection {...defaultProps} />);
    expect(screen.getByText('Disabilities')).toBeTruthy();
  });

  it('renders Insurance Provider label', () => {
    wrap(<StudentMedicalSection {...defaultProps} />);
    expect(screen.getByText('Insurance Provider')).toBeTruthy();
  });

  it('renders Policy Number label', () => {
    wrap(<StudentMedicalSection {...defaultProps} />);
    expect(screen.getByText('Policy Number')).toBeTruthy();
  });

  it('renders Special Dietary Requirements label', () => {
    wrap(<StudentMedicalSection {...defaultProps} />);
    expect(screen.getByText('Special Dietary Requirements')).toBeTruthy();
  });

  it('renders emergency medical contact input', () => {
    wrap(<StudentMedicalSection {...defaultProps} />);
    expect(screen.getByTestId('input-emergency_medical_contact')).toBeTruthy();
  });

  it('renders insurance provider input', () => {
    wrap(<StudentMedicalSection {...defaultProps} />);
    expect(screen.getByTestId('input-insurance_provider')).toBeTruthy();
  });

  it('renders known allergies textarea', () => {
    wrap(<StudentMedicalSection {...defaultProps} />);
    expect(screen.getByTestId('textarea-known_allergies')).toBeTruthy();
  });

  it('renders current medications textarea', () => {
    wrap(<StudentMedicalSection {...defaultProps} />);
    expect(screen.getByTestId('textarea-current_medications')).toBeTruthy();
  });

  it('renders blood group options', () => {
    wrap(<StudentMedicalSection {...defaultProps} />);
    expect(screen.getByText('A+')).toBeTruthy();
    expect(screen.getByText('B+')).toBeTruthy();
  });

  it('renders genotype options', () => {
    wrap(<StudentMedicalSection {...defaultProps} />);
    expect(screen.getByText('AA')).toBeTruthy();
    expect(screen.getByText('AS')).toBeTruthy();
  });

  it('calls handleChange when emergency contact changes', () => {
    const handleChange = vi.fn();
    wrap(<StudentMedicalSection {...defaultProps} handleChange={handleChange} />);
    fireEvent.change(screen.getByTestId('input-emergency_medical_contact'), { target: { value: 'Dr. Jones' } });
    expect(handleChange).toHaveBeenCalledWith('emergency_medical_contact', 'Dr. Jones');
  });
});
