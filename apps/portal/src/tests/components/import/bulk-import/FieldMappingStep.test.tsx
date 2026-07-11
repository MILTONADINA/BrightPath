import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select-wrapper">
      <select value={value} onChange={(e) => onValueChange && onValueChange(e.target.value)}>
        {children}
      </select>
    </div>
  ),
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: any) => <div data-testid="scroll-area">{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableCell: ({ children }: any) => <td>{children}</td>,
}));

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

const DEFAULT_PROPS = {
  entityType: 'students' as const,
  headers: ['Name', 'Student ID', 'Email'],
  rows: [
    { Name: 'Alice', 'Student ID': 'ADM001', Email: 'alice@school.edu' },
    { Name: 'Bob', 'Student ID': 'ADM002', Email: 'bob@school.edu' },
  ],
  mapping: {},
  onMappingChange: vi.fn(),
  fileName: 'students.csv',
  isProcessing: false,
  onBack: vi.fn(),
  onValidate: vi.fn(),
};

describe('FieldMappingStep (bulk-import)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders row count', async () => {
    const { FieldMappingStep } = await import('@/components/import/bulk-import/FieldMappingStep');
    render(
      <Wrapper>
        <FieldMappingStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    expect(screen.getByText(/2 rows detected/i)).toBeDefined();
  });

  it('renders file name', async () => {
    const { FieldMappingStep } = await import('@/components/import/bulk-import/FieldMappingStep');
    render(
      <Wrapper>
        <FieldMappingStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    expect(screen.getByText('students.csv')).toBeDefined();
  });

  it('renders required fields for students entity', async () => {
    const { FieldMappingStep } = await import('@/components/import/bulk-import/FieldMappingStep');
    render(
      <Wrapper>
        <FieldMappingStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    // students requires: full_name, admission_number, date_of_birth, gender
    // (date_of_birth/gender are NOT-NULL on the students table)
    expect(screen.getByText(/full_name \*/i)).toBeDefined();
    expect(screen.getByText(/admission_number \*/i)).toBeDefined();
    expect(screen.getByText(/date_of_birth \*/i)).toBeDefined();
    expect(screen.getByText(/gender \*/i)).toBeDefined();
  });

  it('renders preview section', async () => {
    const { FieldMappingStep } = await import('@/components/import/bulk-import/FieldMappingStep');
    render(
      <Wrapper>
        <FieldMappingStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    expect(screen.getByText(/preview \(first 5 rows\)/i)).toBeDefined();
  });

  it('calls onBack when Back clicked', async () => {
    const { FieldMappingStep } = await import('@/components/import/bulk-import/FieldMappingStep');
    const onBack = vi.fn();
    render(
      <Wrapper>
        <FieldMappingStep {...DEFAULT_PROPS} onBack={onBack} />
      </Wrapper>
    );
    fireEvent.click(screen.getByText('Back'));
    expect(onBack).toHaveBeenCalled();
  });

  it('calls onValidate when Next: Validate clicked', async () => {
    const { FieldMappingStep } = await import('@/components/import/bulk-import/FieldMappingStep');
    const onValidate = vi.fn();
    render(
      <Wrapper>
        <FieldMappingStep {...DEFAULT_PROPS} onValidate={onValidate} />
      </Wrapper>
    );
    fireEvent.click(screen.getByText('Next: Validate'));
    expect(onValidate).toHaveBeenCalled();
  });

  it('disables validate button when isProcessing', async () => {
    const { FieldMappingStep } = await import('@/components/import/bulk-import/FieldMappingStep');
    render(
      <Wrapper>
        <FieldMappingStep {...DEFAULT_PROPS} isProcessing={true} />
      </Wrapper>
    );
    const btn = screen.getByText('Next: Validate');
    expect((btn as HTMLButtonElement).disabled).toBe(true);
  });

  it('renders staff required fields when entityType=staff', async () => {
    const { FieldMappingStep } = await import('@/components/import/bulk-import/FieldMappingStep');
    render(
      <Wrapper>
        <FieldMappingStep {...DEFAULT_PROPS} entityType="staff" />
      </Wrapper>
    );
    // staff requires: full_name, role, email, date_of_birth, gender, phone
    // (importStaff throws on any blank one before insert — see bulk-import-execute)
    expect(screen.getByText(/full_name \*/i)).toBeDefined();
    expect(screen.getByText(/role \*/i)).toBeDefined();
    expect(screen.getByText(/email \*/i)).toBeDefined();
    expect(screen.getByText(/date_of_birth \*/i)).toBeDefined();
    expect(screen.getByText(/gender \*/i)).toBeDefined();
    expect(screen.getByText(/phone \*/i)).toBeDefined();
  });

  it('does not render file name when undefined', async () => {
    const { FieldMappingStep } = await import('@/components/import/bulk-import/FieldMappingStep');
    render(
      <Wrapper>
        <FieldMappingStep {...DEFAULT_PROPS} fileName={undefined} />
      </Wrapper>
    );
    expect(screen.queryByText('students.csv')).toBeNull();
  });
});
