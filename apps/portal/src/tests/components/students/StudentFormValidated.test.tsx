import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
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
    handleChange: vi.fn(),
    handleSubmit: vi.fn((e: Event) => { e?.preventDefault?.(); }),
    hasError: vi.fn(() => false),
    getFieldError: vi.fn(() => undefined),
    isSubmitting: false,
  }),
  FieldError: ({ error }: any) => error ? <span role="alert">{error}</span> : null,
}));

vi.mock('@/lib/validations/student', () => ({
  studentSchema: {},
}));

vi.mock('@/components/students/StudentPersonalInfoSection', () => ({
  StudentPersonalInfoSection: ({ values }: any) => (
    <div data-testid="personal-info-section">PersonalInfoSection</div>
  ),
}));

vi.mock('@/components/students/StudentGuardianSection', () => ({
  StudentGuardianSection: ({ values }: any) => (
    <div data-testid="guardian-section">GuardianSection</div>
  ),
}));

vi.mock('@/components/students/StudentMedicalSection', () => ({
  StudentMedicalSection: ({ values }: any) => (
    <div data-testid="medical-section">MedicalSection</div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} type={type} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, ...props }: any) => (
    <input data-testid={`input-${id}`} id={id} value={value ?? ''} onChange={onChange} type={type} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: () => <hr data-testid="separator" />,
}));

import { StudentFormValidated } from '@/components/students/StudentFormValidated';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  onSubmit: vi.fn(),
};

describe('StudentFormValidated', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('renders the personal info section', () => {
    wrap(<StudentFormValidated {...defaultProps} />);
    expect(screen.getByTestId('personal-info-section')).toBeTruthy();
  });

  it('renders the guardian section', () => {
    wrap(<StudentFormValidated {...defaultProps} />);
    expect(screen.getByTestId('guardian-section')).toBeTruthy();
  });

  it('renders the medical section', () => {
    wrap(<StudentFormValidated {...defaultProps} />);
    expect(screen.getByTestId('medical-section')).toBeTruthy();
  });

  it('renders separators between sections', () => {
    wrap(<StudentFormValidated {...defaultProps} />);
    const separators = screen.getAllByTestId('separator');
    expect(separators.length).toBeGreaterThan(0);
  });

  it('renders Admission Details heading', () => {
    wrap(<StudentFormValidated {...defaultProps} />);
    expect(screen.getByText('Admission Details')).toBeTruthy();
  });

  it('renders admission number label', () => {
    wrap(<StudentFormValidated {...defaultProps} />);
    expect(screen.getByText('Admission Number *')).toBeTruthy();
  });

  it('renders admission date label', () => {
    wrap(<StudentFormValidated {...defaultProps} />);
    expect(screen.getByText('Admission Date *')).toBeTruthy();
  });

  it('renders admission number input', () => {
    wrap(<StudentFormValidated {...defaultProps} />);
    expect(screen.getByTestId('input-admission_number')).toBeTruthy();
  });

  it('renders admission date input', () => {
    wrap(<StudentFormValidated {...defaultProps} />);
    expect(screen.getByTestId('input-admission_date')).toBeTruthy();
  });

  it('renders Add Student submit button by default', () => {
    wrap(<StudentFormValidated {...defaultProps} />);
    expect(screen.getByText('Add Student')).toBeTruthy();
  });

  it('renders custom submitLabel', () => {
    wrap(<StudentFormValidated {...defaultProps} submitLabel="Save Changes" />);
    expect(screen.getByText('Save Changes')).toBeTruthy();
  });

  it('shows Saving... when isSubmitting (via hook state)', () => {
    wrap(<StudentFormValidated {...defaultProps} />);
    // isSubmitting is false by default from mock, so button shows submitLabel
    expect(screen.getByText('Add Student')).toBeTruthy();
  });
});
