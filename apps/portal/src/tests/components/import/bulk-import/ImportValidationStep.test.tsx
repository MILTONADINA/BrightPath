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
  Button: ({ children, onClick, disabled, variant, size }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div data-testid="alert-description">{children}</div>,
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

const VALID_RESULT = {
  valid: true,
  totalRows: 10,
  validRows: 10,
  invalidRows: 0,
  errors: [],
  duplicates: [],
  warnings: [],
  errorsTotal: 0,
  warningsTotal: 0,
  errorsTruncated: false,
  warningsTruncated: false,
};

const INVALID_RESULT = {
  valid: false,
  totalRows: 5,
  validRows: 3,
  invalidRows: 2,
  errors: [
    { row: 1, field: 'full_name', message: 'Required field missing', value: '' },
    { row: 3, field: 'admission_number', message: 'Duplicate ID', value: 'ADM001' },
  ],
  duplicates: [],
  warnings: [],
  errorsTotal: 2,
  warningsTotal: 0,
  errorsTruncated: false,
  warningsTruncated: false,
};

describe('ImportValidationStep (bulk-import)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders validation results header', async () => {
    const { ImportValidationStep } = await import('@/components/import/bulk-import/ImportValidationStep');
    render(
      <Wrapper>
        <ImportValidationStep
          validationResult={VALID_RESULT}
          isProcessing={false}
          onBack={vi.fn()}
          onCommit={vi.fn()}
          onDownloadErrors={vi.fn()}
        />
      </Wrapper>
    );
    expect(screen.getByText('Validation results')).toBeDefined();
  });

  it('shows valid row count for successful validation', async () => {
    const { ImportValidationStep } = await import('@/components/import/bulk-import/ImportValidationStep');
    render(
      <Wrapper>
        <ImportValidationStep
          validationResult={VALID_RESULT}
          isProcessing={false}
          onBack={vi.fn()}
          onCommit={vi.fn()}
          onDownloadErrors={vi.fn()}
        />
      </Wrapper>
    );
    expect(screen.getByText(/10 valid/i)).toBeDefined();
    expect(screen.getByText(/0 errors/i)).toBeDefined();
  });

  it('shows all rows valid alert on success', async () => {
    const { ImportValidationStep } = await import('@/components/import/bulk-import/ImportValidationStep');
    render(
      <Wrapper>
        <ImportValidationStep
          validationResult={VALID_RESULT}
          isProcessing={false}
          onBack={vi.fn()}
          onCommit={vi.fn()}
          onDownloadErrors={vi.fn()}
        />
      </Wrapper>
    );
    expect(screen.getByText(/all rows valid/i)).toBeDefined();
  });

  it('shows error list when validation fails', async () => {
    const { ImportValidationStep } = await import('@/components/import/bulk-import/ImportValidationStep');
    render(
      <Wrapper>
        <ImportValidationStep
          validationResult={INVALID_RESULT}
          isProcessing={false}
          onBack={vi.fn()}
          onCommit={vi.fn()}
          onDownloadErrors={vi.fn()}
        />
      </Wrapper>
    );
    expect(screen.getByText(/row 1/i)).toBeDefined();
    expect(screen.getByText(/row 3/i)).toBeDefined();
  });

  it('Commit Import button disabled when validation failed', async () => {
    const { ImportValidationStep } = await import('@/components/import/bulk-import/ImportValidationStep');
    render(
      <Wrapper>
        <ImportValidationStep
          validationResult={INVALID_RESULT}
          isProcessing={false}
          onBack={vi.fn()}
          onCommit={vi.fn()}
          onDownloadErrors={vi.fn()}
        />
      </Wrapper>
    );
    const commitBtn = screen.getByText('Commit Import');
    expect((commitBtn as HTMLButtonElement).disabled).toBe(true);
  });

  it('Commit Import button enabled when valid', async () => {
    const { ImportValidationStep } = await import('@/components/import/bulk-import/ImportValidationStep');
    render(
      <Wrapper>
        <ImportValidationStep
          validationResult={VALID_RESULT}
          isProcessing={false}
          onBack={vi.fn()}
          onCommit={vi.fn()}
          onDownloadErrors={vi.fn()}
        />
      </Wrapper>
    );
    const commitBtn = screen.getByText('Commit Import');
    expect((commitBtn as HTMLButtonElement).disabled).toBe(false);
  });

  it('calls onBack when Back clicked', async () => {
    const { ImportValidationStep } = await import('@/components/import/bulk-import/ImportValidationStep');
    const onBack = vi.fn();
    render(
      <Wrapper>
        <ImportValidationStep
          validationResult={VALID_RESULT}
          isProcessing={false}
          onBack={onBack}
          onCommit={vi.fn()}
          onDownloadErrors={vi.fn()}
        />
      </Wrapper>
    );
    fireEvent.click(screen.getByText('Back'));
    expect(onBack).toHaveBeenCalled();
  });

  it('calls onCommit when Commit Import clicked', async () => {
    const { ImportValidationStep } = await import('@/components/import/bulk-import/ImportValidationStep');
    const onCommit = vi.fn();
    render(
      <Wrapper>
        <ImportValidationStep
          validationResult={VALID_RESULT}
          isProcessing={false}
          onBack={vi.fn()}
          onCommit={onCommit}
          onDownloadErrors={vi.fn()}
        />
      </Wrapper>
    );
    fireEvent.click(screen.getByText('Commit Import'));
    expect(onCommit).toHaveBeenCalled();
  });

  it('shows Download errors button when errors exist', async () => {
    const { ImportValidationStep } = await import('@/components/import/bulk-import/ImportValidationStep');
    render(
      <Wrapper>
        <ImportValidationStep
          validationResult={INVALID_RESULT}
          isProcessing={false}
          onBack={vi.fn()}
          onCommit={vi.fn()}
          onDownloadErrors={vi.fn()}
        />
      </Wrapper>
    );
    expect(screen.getByText(/download errors/i)).toBeDefined();
  });

  it('disables Commit Import when isProcessing', async () => {
    const { ImportValidationStep } = await import('@/components/import/bulk-import/ImportValidationStep');
    render(
      <Wrapper>
        <ImportValidationStep
          validationResult={VALID_RESULT}
          isProcessing={true}
          onBack={vi.fn()}
          onCommit={vi.fn()}
          onDownloadErrors={vi.fn()}
        />
      </Wrapper>
    );
    const commitBtn = screen.getByText('Commit Import');
    expect((commitBtn as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows warnings alert when warnings exist', async () => {
    const { ImportValidationStep } = await import('@/components/import/bulk-import/ImportValidationStep');
    const resultWithWarnings = {
      ...INVALID_RESULT,
      warnings: [{ row: 2, message: 'Will update existing record' }],
      warningsTotal: 1,
    };
    render(
      <Wrapper>
        <ImportValidationStep
          validationResult={resultWithWarnings}
          isProcessing={false}
          onBack={vi.fn()}
          onCommit={vi.fn()}
          onDownloadErrors={vi.fn()}
        />
      </Wrapper>
    );
    expect(screen.getByText(/1 warnings/i)).toBeDefined();
  });

  it('shows overflow notice when more than 20 errors', async () => {
    const { ImportValidationStep } = await import('@/components/import/bulk-import/ImportValidationStep');
    const manyErrors = Array.from({ length: 25 }, (_, i) => ({
      row: i + 1,
      field: 'full_name',
      message: 'Required',
      value: '',
    }));
    render(
      <Wrapper>
        <ImportValidationStep
          validationResult={{
            ...INVALID_RESULT,
            errors: manyErrors.slice(0, 20),
            errorsTotal: 25,
            errorsTruncated: true,
            invalidRows: 25,
          }}
          isProcessing={false}
          onBack={vi.fn()}
          onCommit={vi.fn()}
          onDownloadErrors={vi.fn()}
        />
      </Wrapper>
    );
    expect(screen.getByText(/and 5 more errors/i)).toBeDefined();
    expect(screen.getByText(/bounded diagnostic sample/i)).toBeDefined();
  });
});
