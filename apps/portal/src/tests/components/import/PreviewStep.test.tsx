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

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, ...props }: any) => (
    <input value={value ?? ''} onChange={onChange} {...props} />
  ),
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableCell: ({ children }: any) => <td>{children}</td>,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: any) => <div data-testid="scroll-area">{children}</div>,
}));

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

const SAMPLE_ROWS = [
  { Name: 'Alice Kamau', 'Student ID': 'ADM001' },
  { Name: 'Bob Otieno', 'Student ID': 'ADM002' },
  { Name: 'Carol Mwangi', 'Student ID': 'ADM003' },
];

const DEFAULT_PROPS = {
  editedRows: SAMPLE_ROWS,
  requiredFields: ['full_name', 'admission_number'],
  mapping: { full_name: 'Name', admission_number: 'Student ID' },
  onUpdateRow: vi.fn(),
  onValidate: vi.fn(),
  onBack: vi.fn(),
};

describe('PreviewStep', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders preview header', async () => {
    const { PreviewStep } = await import('@/components/import/PreviewStep');
    render(
      <Wrapper>
        <PreviewStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    expect(screen.getByText('Preview and Edit Data')).toBeDefined();
  });

  it('shows row count in description', async () => {
    const { PreviewStep } = await import('@/components/import/PreviewStep');
    render(
      <Wrapper>
        <PreviewStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    expect(screen.getByText(/review and edit 3 rows/i)).toBeDefined();
  });

  it('renders table with column headers', async () => {
    const { PreviewStep } = await import('@/components/import/PreviewStep');
    render(
      <Wrapper>
        <PreviewStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    // required fields become headers (underscores replaced with spaces + asterisk)
    expect(screen.getByText(/full name \*/i)).toBeDefined();
    expect(screen.getByText(/admission number \*/i)).toBeDefined();
  });

  it('renders row numbers', async () => {
    const { PreviewStep } = await import('@/components/import/PreviewStep');
    render(
      <Wrapper>
        <PreviewStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    expect(screen.getByText('1')).toBeDefined();
    expect(screen.getByText('2')).toBeDefined();
    expect(screen.getByText('3')).toBeDefined();
  });

  it('calls onBack when Back to mapping clicked', async () => {
    const { PreviewStep } = await import('@/components/import/PreviewStep');
    const onBack = vi.fn();
    render(
      <Wrapper>
        <PreviewStep {...DEFAULT_PROPS} onBack={onBack} />
      </Wrapper>
    );
    fireEvent.click(screen.getByText('Back to mapping'));
    expect(onBack).toHaveBeenCalled();
  });

  it('calls onValidate when Next: Validate clicked', async () => {
    const { PreviewStep } = await import('@/components/import/PreviewStep');
    const onValidate = vi.fn();
    render(
      <Wrapper>
        <PreviewStep {...DEFAULT_PROPS} onValidate={onValidate} />
      </Wrapper>
    );
    fireEvent.click(screen.getByText('Next: Validate'));
    expect(onValidate).toHaveBeenCalled();
  });

  it('shows scroll area', async () => {
    const { PreviewStep } = await import('@/components/import/PreviewStep');
    render(
      <Wrapper>
        <PreviewStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    expect(screen.getByTestId('scroll-area')).toBeDefined();
  });

  it('shows overflow message when rows > 100', async () => {
    const { PreviewStep } = await import('@/components/import/PreviewStep');
    const manyRows = Array.from({ length: 101 }, (_, i) => ({
      Name: `Student ${i}`,
      'Student ID': `ADM${i}`,
    }));
    render(
      <Wrapper>
        <PreviewStep {...DEFAULT_PROPS} editedRows={manyRows} />
      </Wrapper>
    );
    expect(screen.getByText(/showing all rows/i)).toBeDefined();
    expect(screen.getByText(/101 rows will be validated/i)).toBeDefined();
  });
});
