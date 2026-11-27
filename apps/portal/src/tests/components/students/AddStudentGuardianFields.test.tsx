import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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

vi.mock('@/components/ui/form', () => ({
  FormControl: ({ children }: any) => <div>{children}</div>,
  FormDescription: ({ children }: any) => <div data-testid="form-description">{children}</div>,
  FormField: ({ render, name }: any) => render({ field: { value: '', onChange: vi.fn(), name } }),
  FormItem: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormMessage: () => null,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, placeholder, type, ...props }: any) => (
    <input
      data-testid={`input-${id || placeholder?.replace(/\s+/g, '-').toLowerCase() || 'field'}`}
      id={id}
      placeholder={placeholder}
      type={type}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => (
    <div data-testid="select">{children}</div>
  ),
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ placeholder, ...props }: any) => (
    <textarea data-testid="textarea" placeholder={placeholder} {...props} />
  ),
}));

import {
  AddStudentGuardianFields,
  AddStudentMedicalAndEnrollmentFields,
} from '@/components/students/AddStudentGuardianFields';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockForm = {
  control: {},
} as any;

describe('AddStudentGuardianFields', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<AddStudentGuardianFields form={mockForm} />);
    expect(container.firstChild).toBeTruthy();
  });

  it('renders Guardian Information heading', () => {
    wrap(<AddStudentGuardianFields form={mockForm} />);
    expect(screen.getByText('Guardian Information')).toBeTruthy();
  });

  it('renders Guardian Name label', () => {
    wrap(<AddStudentGuardianFields form={mockForm} />);
    expect(screen.getByText('Guardian Name')).toBeTruthy();
  });

  it('renders Relationship label', () => {
    wrap(<AddStudentGuardianFields form={mockForm} />);
    expect(screen.getByText('Relationship')).toBeTruthy();
  });

  it('renders Guardian Email label', () => {
    wrap(<AddStudentGuardianFields form={mockForm} />);
    expect(screen.getByText('Guardian Email')).toBeTruthy();
  });

  it('renders Guardian Phone label', () => {
    wrap(<AddStudentGuardianFields form={mockForm} />);
    expect(screen.getByText('Guardian Phone')).toBeTruthy();
  });

  it('renders guardian name placeholder', () => {
    wrap(<AddStudentGuardianFields form={mockForm} />);
    expect(screen.getByPlaceholderText('Jane Doe')).toBeTruthy();
  });

  it('renders guardian email placeholder', () => {
    wrap(<AddStudentGuardianFields form={mockForm} />);
    expect(screen.getByPlaceholderText('parent@example.com')).toBeTruthy();
  });

  it('renders relationship options in select', () => {
    wrap(<AddStudentGuardianFields form={mockForm} />);
    expect(screen.getByText('Father')).toBeTruthy();
    expect(screen.getByText('Mother')).toBeTruthy();
    expect(screen.getByText('Guardian')).toBeTruthy();
  });

  it('renders relationship description', () => {
    wrap(<AddStudentGuardianFields form={mockForm} />);
    expect(screen.getByText("Guardian's relationship to student")).toBeTruthy();
  });

  it('renders primary contact description', () => {
    wrap(<AddStudentGuardianFields form={mockForm} />);
    expect(screen.getByText('Primary contact number for guardian')).toBeTruthy();
  });

  it('renders uncle relationship option', () => {
    wrap(<AddStudentGuardianFields form={mockForm} />);
    expect(screen.getByText('Uncle')).toBeTruthy();
  });

  it('renders sibling relationship option', () => {
    wrap(<AddStudentGuardianFields form={mockForm} />);
    expect(screen.getByText('Sibling')).toBeTruthy();
  });
});

describe('AddStudentMedicalAndEnrollmentFields', () => {
  const classSections = [
    { id: 'cs-1', name: 'Form 1A' },
    { id: 'cs-2', name: 'Form 2B' },
  ];
  const academicYears = [
    { id: 'ay-1', name: '2025', is_current: true },
    { id: 'ay-2', name: '2024', is_current: false },
  ];

  it('renders without crashing', () => {
    const { container } = wrap(
      <AddStudentMedicalAndEnrollmentFields
        form={mockForm}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
        classSections={classSections}
        academicYears={academicYears}
      />
    );
    expect(container.firstChild).toBeTruthy();
  });

  it('renders Medical Information label', () => {
    wrap(
      <AddStudentMedicalAndEnrollmentFields
        form={mockForm}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
        classSections={classSections}
        academicYears={academicYears}
      />
    );
    expect(screen.getByText('Medical Information (Optional)')).toBeTruthy();
  });

  it('renders medical info textarea placeholder', () => {
    wrap(
      <AddStudentMedicalAndEnrollmentFields
        form={mockForm}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
        classSections={classSections}
        academicYears={academicYears}
      />
    );
    expect(screen.getByPlaceholderText('Any allergies, medical conditions, or special needs...')).toBeTruthy();
  });

  it('renders Class Enrollment section heading', () => {
    wrap(
      <AddStudentMedicalAndEnrollmentFields
        form={mockForm}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
        classSections={classSections}
        academicYears={academicYears}
      />
    );
    expect(screen.getByText('Class Enrollment (Optional)')).toBeTruthy();
  });

  it('renders Academic Year label', () => {
    wrap(
      <AddStudentMedicalAndEnrollmentFields
        form={mockForm}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
        classSections={classSections}
        academicYears={academicYears}
      />
    );
    expect(screen.getByText('Academic Year')).toBeTruthy();
  });

  it('renders Class Section label', () => {
    wrap(
      <AddStudentMedicalAndEnrollmentFields
        form={mockForm}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
        classSections={classSections}
        academicYears={academicYears}
      />
    );
    expect(screen.getByText('Class Section')).toBeTruthy();
  });

  it('renders academic year options', () => {
    wrap(
      <AddStudentMedicalAndEnrollmentFields
        form={mockForm}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
        classSections={classSections}
        academicYears={academicYears}
      />
    );
    expect(screen.getByText('2025 (Current)')).toBeTruthy();
    expect(screen.getByText('2024')).toBeTruthy();
  });

  it('renders class section options', () => {
    wrap(
      <AddStudentMedicalAndEnrollmentFields
        form={mockForm}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
        classSections={classSections}
        academicYears={academicYears}
      />
    );
    expect(screen.getByText('Form 1A')).toBeTruthy();
    expect(screen.getByText('Form 2B')).toBeTruthy();
  });

  it('renders enrollment description', () => {
    wrap(
      <AddStudentMedicalAndEnrollmentFields
        form={mockForm}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
        classSections={classSections}
        academicYears={academicYears}
      />
    );
    expect(screen.getByText('Select to enroll student in a class')).toBeTruthy();
  });

  it('renders with undefined classSections and academicYears', () => {
    wrap(
      <AddStudentMedicalAndEnrollmentFields
        form={mockForm}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
        classSections={undefined}
        academicYears={undefined}
      />
    );
    expect(screen.getByText('Class Enrollment (Optional)')).toBeTruthy();
  });
});
