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
    <button onClick={onClick} disabled={disabled} data-variant={variant} data-size={size}>{children}</button>
  ),
}));

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

describe('ValidationStep', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders validation results header', async () => {
    const { ValidationStep } = await import('@/components/import/ValidationStep');
    render(
      <Wrapper>
        <ValidationStep
          totalRows={10}
          validationErrors={[]}
          onDownloadErrors={vi.fn()}
          onImport={vi.fn()}
          onBack={vi.fn()}
        />
      </Wrapper>
    );
    expect(screen.getByText('Validation results')).toBeDefined();
  });

  it('shows count of valid and error rows', async () => {
    const { ValidationStep } = await import('@/components/import/ValidationStep');
    render(
      <Wrapper>
        <ValidationStep
          totalRows={10}
          validationErrors={[{ row: 3, errors: ['Email required'], data: {} }]}
          onDownloadErrors={vi.fn()}
          onImport={vi.fn()}
          onBack={vi.fn()}
        />
      </Wrapper>
    );
    expect(screen.getByText(/9 valid/i)).toBeDefined();
    expect(screen.getByText(/1 errors/i)).toBeDefined();
  });

  it('shows all rows valid message when no errors', async () => {
    const { ValidationStep } = await import('@/components/import/ValidationStep');
    render(
      <Wrapper>
        <ValidationStep
          totalRows={10}
          validationErrors={[]}
          onDownloadErrors={vi.fn()}
          onImport={vi.fn()}
          onBack={vi.fn()}
        />
      </Wrapper>
    );
    expect(screen.getByText(/all rows valid/i)).toBeDefined();
  });

  it('shows error list when errors exist', async () => {
    const { ValidationStep } = await import('@/components/import/ValidationStep');
    render(
      <Wrapper>
        <ValidationStep
          totalRows={5}
          validationErrors={[
            { row: 2, errors: ['Name is required'], data: {} },
            { row: 4, errors: ['ID already exists'], data: {} },
          ]}
          onDownloadErrors={vi.fn()}
          onImport={vi.fn()}
          onBack={vi.fn()}
        />
      </Wrapper>
    );
    expect(screen.getByText(/row 2/i)).toBeDefined();
    expect(screen.getByText(/row 4/i)).toBeDefined();
  });

  it('Import button disabled when all rows have errors', async () => {
    const { ValidationStep } = await import('@/components/import/ValidationStep');
    render(
      <Wrapper>
        <ValidationStep
          totalRows={1}
          validationErrors={[{ row: 1, errors: ['Required'], data: {} }]}
          onDownloadErrors={vi.fn()}
          onImport={vi.fn()}
          onBack={vi.fn()}
        />
      </Wrapper>
    );
    const importBtn = screen.getByText(/import 0 rows/i);
    expect((importBtn as HTMLButtonElement).disabled).toBe(true);
  });

  it('Import button enabled when some rows are valid', async () => {
    const { ValidationStep } = await import('@/components/import/ValidationStep');
    render(
      <Wrapper>
        <ValidationStep
          totalRows={5}
          validationErrors={[{ row: 1, errors: ['Error'], data: {} }]}
          onDownloadErrors={vi.fn()}
          onImport={vi.fn()}
          onBack={vi.fn()}
        />
      </Wrapper>
    );
    const importBtn = screen.getByText(/import 4 rows/i);
    expect((importBtn as HTMLButtonElement).disabled).toBe(false);
  });

  it('calls onBack when Back to preview clicked', async () => {
    const { ValidationStep } = await import('@/components/import/ValidationStep');
    const onBack = vi.fn();
    render(
      <Wrapper>
        <ValidationStep
          totalRows={10}
          validationErrors={[]}
          onDownloadErrors={vi.fn()}
          onImport={vi.fn()}
          onBack={onBack}
        />
      </Wrapper>
    );
    fireEvent.click(screen.getByText('Back to preview'));
    expect(onBack).toHaveBeenCalled();
  });

  it('shows Download errors button when errors exist', async () => {
    const { ValidationStep } = await import('@/components/import/ValidationStep');
    render(
      <Wrapper>
        <ValidationStep
          totalRows={5}
          validationErrors={[{ row: 1, errors: ['Error'], data: {} }]}
          onDownloadErrors={vi.fn()}
          onImport={vi.fn()}
          onBack={vi.fn()}
        />
      </Wrapper>
    );
    expect(screen.getByText(/download errors/i)).toBeDefined();
  });

  it('shows overflow notice when more than 10 errors', async () => {
    const { ValidationStep } = await import('@/components/import/ValidationStep');
    const errors = Array.from({ length: 15 }, (_, i) => ({ row: i + 1, errors: ['Error'], data: {} }));
    render(
      <Wrapper>
        <ValidationStep
          totalRows={20}
          validationErrors={errors}
          onDownloadErrors={vi.fn()}
          onImport={vi.fn()}
          onBack={vi.fn()}
        />
      </Wrapper>
    );
    expect(screen.getByText(/and 5 more errors/i)).toBeDefined();
  });
});

describe('CompleteStep', () => {
  it('renders backend row errors for a partial import', async () => {
    const { CompleteStep } = await import('@/components/import/ValidationStep');
    render(
      <Wrapper>
        <CompleteStep
          importResult={{
            success: 1,
            failed: 1,
            errors: [{ row: 3, error: 'Email already exists' }],
          }}
          onReset={vi.fn()}
        />
      </Wrapper>
    );

    expect(screen.getByText(/row 3/i)).toBeDefined();
    expect(screen.getByText(/email already exists/i)).toBeDefined();
  });
});
