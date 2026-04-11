import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...p }: any) => <button onClick={onClick} disabled={disabled} {...p}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ onChange, value, placeholder, ...p }: any) => <input onChange={onChange} value={value ?? ''} placeholder={placeholder} {...p} />,
}));

vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...p }: any) => <label {...p}>{children}</label> }));

// Dialog: always render content regardless of open state so we can test trigger + content together
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: any) => <div data-testid="dialog">{children}</div>,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogTrigger: ({ children }: any) => <div data-testid="dialog-trigger">{children}</div>,
}));

import { MedicalRecordFormDialog } from '@/pages/nurse/MedicalRecordFormDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultFormData = {
  blood_group: '',
  genotype: '',
  known_allergies: '',
  current_medications: '',
  medical_conditions: '',
  emergency_medical_contact: '',
};

const mockStudents = [
  { id: 's1', admission_number: 'A001', profiles: { full_name: 'Alice Kamau' } },
  { id: 's2', admission_number: 'A002', profiles: { full_name: 'Bob Ochieng' } },
];

describe('MedicalRecordFormDialog', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <MedicalRecordFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={false}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        selectedStudentId=""
        onStudentChange={vi.fn()}
        students={mockStudents}
        onSave={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders Add Record trigger button', () => {
    wrap(
      <MedicalRecordFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={false}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        selectedStudentId=""
        onStudentChange={vi.fn()}
        students={mockStudents}
        onSave={vi.fn()}
      />
    );
    expect(screen.getByText('Add Record')).toBeTruthy();
  });

  it('renders New Medical Record title when not editing', () => {
    wrap(
      <MedicalRecordFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={false}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        selectedStudentId=""
        onStudentChange={vi.fn()}
        students={mockStudents}
        onSave={vi.fn()}
      />
    );
    expect(screen.getByText('New Medical Record')).toBeTruthy();
  });

  it('shows Edit Medical Record title when editing=true', () => {
    wrap(
      <MedicalRecordFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={true}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        selectedStudentId="s1"
        onStudentChange={vi.fn()}
        students={mockStudents}
        onSave={vi.fn()}
      />
    );
    expect(screen.getByText('Edit Medical Record')).toBeTruthy();
  });

  it('renders all form field labels', () => {
    wrap(
      <MedicalRecordFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={false}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        selectedStudentId=""
        onStudentChange={vi.fn()}
        students={mockStudents}
        onSave={vi.fn()}
      />
    );
    expect(screen.getByText('Blood Group')).toBeTruthy();
    expect(screen.getByText('Genotype')).toBeTruthy();
    expect(screen.getByText('Known Allergies')).toBeTruthy();
    expect(screen.getByText('Medical Conditions')).toBeTruthy();
    expect(screen.getByText('Current Medications')).toBeTruthy();
    expect(screen.getByText('Emergency Contact')).toBeTruthy();
  });

  it('shows Save Record button when not editing', () => {
    wrap(
      <MedicalRecordFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={false}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        selectedStudentId=""
        onStudentChange={vi.fn()}
        students={mockStudents}
        onSave={vi.fn()}
      />
    );
    expect(screen.getByText('Save Record')).toBeTruthy();
  });

  it('shows Update Record button when editing=true', () => {
    wrap(
      <MedicalRecordFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={true}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        selectedStudentId="s1"
        onStudentChange={vi.fn()}
        students={mockStudents}
        onSave={vi.fn()}
      />
    );
    expect(screen.getByText('Update Record')).toBeTruthy();
  });

  it('calls onSave when Save Record is clicked', () => {
    const onSave = vi.fn();
    wrap(
      <MedicalRecordFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={false}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        selectedStudentId=""
        onStudentChange={vi.fn()}
        students={mockStudents}
        onSave={onSave}
      />
    );
    fireEvent.click(screen.getByText('Save Record'));
    expect(onSave).toHaveBeenCalled();
  });

  it('renders student options', () => {
    wrap(
      <MedicalRecordFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={false}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        selectedStudentId=""
        onStudentChange={vi.fn()}
        students={mockStudents}
        onSave={vi.fn()}
      />
    );
    expect(screen.getByText('Alice Kamau (A001)')).toBeTruthy();
    expect(screen.getByText('Bob Ochieng (A002)')).toBeTruthy();
  });
});
