import { buildCsv, parseCsvRows } from '@/lib/csv/serializeCsv';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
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

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

const DEFAULT_PROPS = {
  file: new File([buildCsv(parseCsvRows(''), { lineEnding: '\n' })], 'students.csv', {
    type: 'text/csv',
  }),
  rowCount: 50,
  headers: ['Name', 'Student ID', 'Email'],
  requiredFields: ['full_name', 'admission_number'],
  optionalFields: ['email', 'phone'],
  mapping: {},
  onMappingChange: vi.fn(),
  onNext: vi.fn(),
  onBack: vi.fn(),
};

describe('MappingStep', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders row count info', async () => {
    const { MappingStep } = await import('@/components/import/MappingStep');
    render(
      <Wrapper>
        <MappingStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    expect(screen.getByText(/50 rows detected/i)).toBeDefined();
  });

  it('renders file name', async () => {
    const { MappingStep } = await import('@/components/import/MappingStep');
    render(
      <Wrapper>
        <MappingStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    expect(screen.getByText('students.csv')).toBeDefined();
  });

  it('renders required fields with asterisk', async () => {
    const { MappingStep } = await import('@/components/import/MappingStep');
    render(
      <Wrapper>
        <MappingStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    expect(screen.getByText(/full_name \*/i)).toBeDefined();
    expect(screen.getByText(/admission_number \*/i)).toBeDefined();
  });

  it('renders optional fields section when optional fields exist', async () => {
    const { MappingStep } = await import('@/components/import/MappingStep');
    render(
      <Wrapper>
        <MappingStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    expect(screen.getByText('Optional fields')).toBeDefined();
  });

  it('does not render optional fields section when empty', async () => {
    const { MappingStep } = await import('@/components/import/MappingStep');
    render(
      <Wrapper>
        <MappingStep {...DEFAULT_PROPS} optionalFields={[]} />
      </Wrapper>
    );
    expect(screen.queryByText('Optional fields')).toBeNull();
  });

  it('calls onBack when Back button clicked', async () => {
    const { MappingStep } = await import('@/components/import/MappingStep');
    const onBack = vi.fn();
    render(
      <Wrapper>
        <MappingStep {...DEFAULT_PROPS} onBack={onBack} />
      </Wrapper>
    );
    fireEvent.click(screen.getByText('Back'));
    expect(onBack).toHaveBeenCalled();
  });

  it('calls onNext when Next button clicked', async () => {
    const { MappingStep } = await import('@/components/import/MappingStep');
    const onNext = vi.fn();
    render(
      <Wrapper>
        <MappingStep {...DEFAULT_PROPS} onNext={onNext} />
      </Wrapper>
    );
    fireEvent.click(screen.getByText('Next: Preview Data'));
    expect(onNext).toHaveBeenCalled();
  });

  it('calls onMappingChange when a select changes', async () => {
    const { MappingStep } = await import('@/components/import/MappingStep');
    const onMappingChange = vi.fn();
    render(
      <Wrapper>
        <MappingStep {...DEFAULT_PROPS} onMappingChange={onMappingChange} />
      </Wrapper>
    );
    const selects = screen.getAllByRole('combobox');
    fireEvent.change(selects[0], { target: { value: 'Name' } });
    expect(onMappingChange).toHaveBeenCalled();
  });

  it('renders without file gracefully', async () => {
    const { MappingStep } = await import('@/components/import/MappingStep');
    render(
      <Wrapper>
        <MappingStep {...DEFAULT_PROPS} file={null} />
      </Wrapper>
    );
    expect(screen.queryByText('students.csv')).toBeNull();
    expect(screen.getByText(/50 rows detected/i)).toBeDefined();
  });
});
