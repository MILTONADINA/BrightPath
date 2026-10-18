import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * CreateBehaviorRecordDialog is now fully wired:
 *  - the Student dropdown is populated from the REAL useStudents() hook (no more
 *    hardcoded "John Kamau"/"Sarah Wanjiku" sample rows), and renders an honest
 *    "No students found" item when the roster is empty;
 *  - the form captures a disciplinary INCIDENT (incident type / severity /
 *    date / location / description / witnesses) — there is no fabricated
 *    "Points" field or "Behavior Point Guidelines" copy any more;
 *  - submitting calls createBehaviorIncident() from @/lib/api/behavior.
 * These tests assert that real contract.
 */

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({
    locale: { timezone: 'Pacific/Kiritimati' },
    isLoading: false,
  }),
}));

// Roster comes from the real students hook now.
let mockStudentsData: any[] = [
  { id: 'stu-1', first_name: 'Amara', last_name: 'Okafor', admission_number: 'ADM-001' },
  { id: 'stu-2', first_name: 'Kwame', last_name: 'Mensah', admission_number: 'ADM-002' },
];
vi.mock('@/hooks/useStudents', () => ({
  useStudents: () => ({ data: mockStudentsData, isLoading: false, error: null }),
}));

// Submission goes through the real behavior API.
const mockCreateIncident = vi.fn().mockResolvedValue({ id: 'inc-1' });
vi.mock('@/lib/api/behavior', () => ({
  createBehaviorIncident: (...a: unknown[]) => mockCreateIncident(...a),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialog-description" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, type, disabled, ...props }: any) => (
    <button
      data-testid="button"
      onClick={onClick}
      data-variant={variant}
      type={type}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, type, placeholder, value, onChange, ...props }: any) => (
    <input
      data-testid={`input-${id || type || 'field'}`}
      id={id}
      type={type}
      placeholder={placeholder}
      value={value}
      onChange={onChange}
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
  Textarea: ({ id, placeholder, rows, value, onChange, ...props }: any) => (
    <textarea
      data-testid={`textarea-${id || 'field'}`}
      id={id}
      placeholder={placeholder}
      rows={rows}
      value={value}
      onChange={onChange}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div data-testid="select">{children}</div>,
  SelectTrigger: ({ children, id, ...props }: any) => <div id={id} data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

import { CreateBehaviorRecordDialog } from '@/components/students/BehaviorRecordDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('CreateBehaviorRecordDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStudentsData = [
      { id: 'stu-1', first_name: 'Amara', last_name: 'Okafor', admission_number: 'ADM-001' },
      { id: 'stu-2', first_name: 'Kwame', last_name: 'Mensah', admission_number: 'ADM-002' },
    ];
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders nothing when open is false', () => {
    const { container } = wrap(
      <CreateBehaviorRecordDialog open={false} onOpenChange={vi.fn()} />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open is true', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('renders Record Student Behavior title', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Record Student Behavior')).toBeTruthy();
  });

  it('renders the incident-focused dialog description', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Document a student behavior or disciplinary incident')).toBeTruthy();
  });

  it('renders Student label', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Student')).toBeTruthy();
  });

  it('renders Incident Type label', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Incident Type')).toBeTruthy();
  });

  it('renders Severity label', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Severity')).toBeTruthy();
  });

  it('renders Incident Date label', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Incident Date')).toBeTruthy();
  });

  it('renders Location and Witnesses optional fields', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Location (Optional)')).toBeTruthy();
    expect(screen.getByText('Witnesses (Optional)')).toBeTruthy();
  });

  it('renders Description label', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Description')).toBeTruthy();
  });

  it('populates the student select from the real students roster', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    // Real fetched students, not the old hardcoded sample rows.
    expect(screen.getByText('Amara Okafor - ADM-001')).toBeTruthy();
    expect(screen.getByText('Kwame Mensah - ADM-002')).toBeTruthy();
    expect(screen.queryByText('John Kamau - 2024/001')).toBeNull();
  });

  it('renders an honest empty student item when the roster is empty', () => {
    mockStudentsData = [];
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('No students found')).toBeTruthy();
  });

  it('renders disciplinary incident-type options (not positive/negative)', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('misconduct')).toBeTruthy();
    expect(screen.getByText('bullying')).toBeTruthy();
    expect(screen.queryByText('Positive')).toBeNull();
  });

  it('renders severity options (minor/moderate/major/severe)', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('minor')).toBeTruthy();
    expect(screen.getByText('moderate')).toBeTruthy();
    expect(screen.getByText('major')).toBeTruthy();
    expect(screen.getByText('severe')).toBeTruthy();
  });

  it('defaults the DATE incident to the tenant calendar day (INV-TIME-001)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T12:30:00.000Z'));
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    const input = screen.getByTestId('input-incident_date') as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(input.value).toBe('2026-08-22');
  });

  it('renders description textarea', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('textarea-description')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('renders Record Behavior button', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Record Behavior')).toBeTruthy();
  });

  it('disables Record Behavior until the required fields are filled', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    const recordBtn = screen.getAllByTestId('button').find(b => b.textContent === 'Record Behavior');
    // No student/type/severity/description selected yet -> cannot submit.
    expect(recordBtn).toBeDisabled();
  });

  it('calls onOpenChange when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={onOpenChange} />);
    const cancelButton = screen.getAllByTestId('button').find(b => b.textContent === 'Cancel');
    fireEvent.click(cancelButton!);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
