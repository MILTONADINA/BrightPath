import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('./hooks/useBulkImport', () => ({}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, ...props }: any) => (
    <button onClick={onClick} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: any) => <div data-testid="progress" data-value={value} />,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
}));

import { BulkImportMappingStep } from '@/components/admin/BulkImportMappingStep';
import type { ImportResult } from '@/components/admin/hooks/useBulkImport';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('BulkImportMappingStep', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <BulkImportMappingStep
        isImporting={false}
        progress={0}
        result={null}
        showCredentials={false}
        onDownloadErrors={vi.fn()}
        onDownloadCredentials={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('shows progress bar when importing', () => {
    wrap(
      <BulkImportMappingStep
        isImporting={true}
        progress={45}
        result={null}
        showCredentials={false}
        onDownloadErrors={vi.fn()}
        onDownloadCredentials={vi.fn()}
      />
    );
    expect(screen.getByTestId('progress')).toBeInTheDocument();
    expect(screen.getByText('45%')).toBeInTheDocument();
  });

  it('does not show progress bar when not importing', () => {
    wrap(
      <BulkImportMappingStep
        isImporting={false}
        progress={0}
        result={null}
        showCredentials={false}
        onDownloadErrors={vi.fn()}
        onDownloadCredentials={vi.fn()}
      />
    );
    expect(screen.queryByTestId('progress')).toBeNull();
  });

  it('shows import results when result is provided', () => {
    const result: ImportResult = { success: 10, failed: 2, errors: [], credentials: [] };
    wrap(
      <BulkImportMappingStep
        isImporting={false}
        progress={100}
        result={result}
        showCredentials={false}
        onDownloadErrors={vi.fn()}
        onDownloadCredentials={vi.fn()}
      />
    );
    expect(screen.getByText('10')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it('shows Success and Failed labels', () => {
    const result: ImportResult = { success: 5, failed: 1, errors: [], credentials: [] };
    wrap(
      <BulkImportMappingStep
        isImporting={false}
        progress={100}
        result={result}
        showCredentials={false}
        onDownloadErrors={vi.fn()}
        onDownloadCredentials={vi.fn()}
      />
    );
    expect(screen.getByText('Success')).toBeInTheDocument();
    expect(screen.getByText('Failed')).toBeInTheDocument();
  });

  it('shows Download Error Report when errors exist', () => {
    const result: ImportResult = {
      success: 3,
      failed: 2,
      errors: [{ row: 1, field: 'email', message: 'Invalid email', severity: 'error' }],
      credentials: [],
    };
    wrap(
      <BulkImportMappingStep
        isImporting={false}
        progress={100}
        result={result}
        showCredentials={false}
        onDownloadErrors={vi.fn()}
        onDownloadCredentials={vi.fn()}
      />
    );
    expect(screen.getByText('Download Error Report')).toBeInTheDocument();
  });

  it('calls onDownloadErrors when error report button is clicked', () => {
    const onDownloadErrors = vi.fn();
    const result: ImportResult = {
      success: 3,
      failed: 2,
      errors: [{ row: 1, field: 'email', message: 'Invalid', severity: 'error' }],
      credentials: [],
    };
    wrap(
      <BulkImportMappingStep
        isImporting={false}
        progress={100}
        result={result}
        showCredentials={false}
        onDownloadErrors={onDownloadErrors}
        onDownloadCredentials={vi.fn()}
      />
    );
    fireEvent.click(screen.getByText('Download Error Report'));
    expect(onDownloadErrors).toHaveBeenCalled();
  });

  it('shows credentials section when showCredentials and credentials exist', () => {
    const result: ImportResult = {
      success: 3,
      failed: 0,
      errors: [],
      credentials: [{ email: 'a@b.com', password: 'pass1' }],
    };
    wrap(
      <BulkImportMappingStep
        isImporting={false}
        progress={100}
        result={result}
        showCredentials={true}
        onDownloadErrors={vi.fn()}
        onDownloadCredentials={vi.fn()}
      />
    );
    expect(screen.getByText('Credentials Generated')).toBeInTheDocument();
  });

  it('calls onDownloadCredentials when download button clicked', () => {
    const onDownloadCredentials = vi.fn();
    const result: ImportResult = {
      success: 3,
      failed: 0,
      errors: [],
      credentials: [{ email: 'a@b.com', password: 'pass1' }],
    };
    wrap(
      <BulkImportMappingStep
        isImporting={false}
        progress={100}
        result={result}
        showCredentials={true}
        onDownloadErrors={vi.fn()}
        onDownloadCredentials={onDownloadCredentials}
      />
    );
    fireEvent.click(screen.getByText('Download'));
    expect(onDownloadCredentials).toHaveBeenCalled();
  });

  it('shows importing text when importing', () => {
    wrap(
      <BulkImportMappingStep
        isImporting={true}
        progress={60}
        result={null}
        showCredentials={false}
        onDownloadErrors={vi.fn()}
        onDownloadCredentials={vi.fn()}
      />
    );
    expect(screen.getByText('Importing users...')).toBeInTheDocument();
  });

  it('does not show results section when result is null', () => {
    wrap(
      <BulkImportMappingStep
        isImporting={false}
        progress={0}
        result={null}
        showCredentials={false}
        onDownloadErrors={vi.fn()}
        onDownloadCredentials={vi.fn()}
      />
    );
    expect(screen.queryByText('Success')).toBeNull();
  });
});
