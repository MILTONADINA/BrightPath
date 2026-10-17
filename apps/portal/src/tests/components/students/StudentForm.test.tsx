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

vi.mock('@/lib/api/students', () => ({
  fetchStudents: vi.fn(),
  createStudent: vi.fn(),
  updateStudent: vi.fn(),
  deleteStudent: vi.fn(),
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} type={type} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children }: any) => <div>{children}</div>,
  FormControl: ({ children }: any) => <div>{children}</div>,
  FormDescription: ({ children }: any) => <p>{children}</p>,
  FormField: ({ render, name, control }: any) => render({ field: {
    value: control?._formValues?.[name] ?? '', onChange: vi.fn(), name, ref: vi.fn(), onBlur: vi.fn(),
  } }),
  FormItem: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormMessage: () => null,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, placeholder, ...props }: any) => (
    <input data-testid={`input-${id || placeholder || 'field'}`} id={id} value={value ?? ''} onChange={onChange} type={type} placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, defaultValue }: any) => <div>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, placeholder, ...props }: any) => (
    <textarea data-testid={`textarea-${id}`} id={id} placeholder={placeholder} {...props} />
  ),
}));

import { StudentForm } from '@/components/students/StudentForm';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  organizationId: 'org-123',
  onSubmit: vi.fn(),
  onCancel: vi.fn(),
  isLoading: false,
};

describe('StudentForm', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it('defaults enrollment @db.Date from the tenant calendar day', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T10:30:00.000Z'));
    const { container } = wrap(<StudentForm {...defaultProps} />);
    const dates = container.querySelectorAll<HTMLInputElement>('input[type="date"]');
    expect(dates[1]?.value).toBe('2026-08-22');
  });

  it('renders Personal Information section', () => {
    wrap(<StudentForm {...defaultProps} />);
    expect(screen.getByText('Personal Information')).toBeTruthy();
  });

  it('renders Additional Information section', () => {
    wrap(<StudentForm {...defaultProps} />);
    expect(screen.getByText('Additional Information')).toBeTruthy();
  });

  it('renders First Name label', () => {
    wrap(<StudentForm {...defaultProps} />);
    expect(screen.getAllByText('First Name *').length).toBeGreaterThan(0);
  });

  it('renders Last Name label', () => {
    wrap(<StudentForm {...defaultProps} />);
    expect(screen.getAllByText('Last Name *').length).toBeGreaterThan(0);
  });

  it('renders Gender label', () => {
    wrap(<StudentForm {...defaultProps} />);
    expect(screen.getAllByText('Gender *').length).toBeGreaterThan(0);
  });

  it('renders Date of Birth label', () => {
    wrap(<StudentForm {...defaultProps} />);
    expect(screen.getAllByText('Date of Birth *').length).toBeGreaterThan(0);
  });

  it('renders Enrollment Date label', () => {
    wrap(<StudentForm {...defaultProps} />);
    expect(screen.getAllByText('Enrollment Date *').length).toBeGreaterThan(0);
  });

  it('renders Nationality label', () => {
    wrap(<StudentForm {...defaultProps} />);
    expect(screen.getAllByText('Nationality').length).toBeGreaterThan(0);
  });

  it('renders National ID label', () => {
    wrap(<StudentForm {...defaultProps} />);
    expect(screen.getAllByText('National ID / Birth Certificate').length).toBeGreaterThan(0);
  });

  it('renders Special Needs label', () => {
    wrap(<StudentForm {...defaultProps} />);
    expect(screen.getAllByText('Special Needs / Accommodations').length).toBeGreaterThan(0);
  });

  it('renders Notes label', () => {
    wrap(<StudentForm {...defaultProps} />);
    expect(screen.getAllByText('Notes').length).toBeGreaterThan(0);
  });

  it('renders Save Student button', () => {
    wrap(<StudentForm {...defaultProps} />);
    expect(screen.getByText('Save Student')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(<StudentForm {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('shows Saving... when isLoading=true', () => {
    wrap(<StudentForm {...defaultProps} isLoading={true} />);
    expect(screen.getByText('Saving...')).toBeTruthy();
  });

  it('disables submit button when isLoading', () => {
    wrap(<StudentForm {...defaultProps} isLoading={true} />);
    const btn = screen.getByText('Saving...').closest('button') as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });
});
