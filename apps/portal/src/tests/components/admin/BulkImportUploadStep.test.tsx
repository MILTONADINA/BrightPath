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
  Button: ({ children, onClick, disabled, variant, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant }: any) => <div data-testid="alert" data-variant={variant}>{children}</div>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
}));

import { BulkImportUploadStep } from '@/components/admin/BulkImportUploadStep';
import type { ValidationIssue } from '@/components/admin/hooks/useBulkImport';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('BulkImportUploadStep', () => {
  const fileInputRef = { current: null } as React.RefObject<HTMLInputElement>;

  it('renders without crashing', () => {
    const { container } = wrap(
      <BulkImportUploadStep
        file={null}
        fileInputRef={fileInputRef}
        isImporting={false}
        validationErrors={[]}
        onDownloadTemplate={vi.fn()}
        onFileUpload={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('shows Step 1 heading', () => {
    wrap(
      <BulkImportUploadStep
        file={null}
        fileInputRef={fileInputRef}
        isImporting={false}
        validationErrors={[]}
        onDownloadTemplate={vi.fn()}
        onFileUpload={vi.fn()}
      />
    );
    expect(screen.getByText('Step 1: Download Template')).toBeInTheDocument();
  });

  it('shows Step 2 heading', () => {
    wrap(
      <BulkImportUploadStep
        file={null}
        fileInputRef={fileInputRef}
        isImporting={false}
        validationErrors={[]}
        onDownloadTemplate={vi.fn()}
        onFileUpload={vi.fn()}
      />
    );
    expect(screen.getByText('Step 2: Upload Completed File')).toBeInTheDocument();
  });

  it('shows Download Template button', () => {
    wrap(
      <BulkImportUploadStep
        file={null}
        fileInputRef={fileInputRef}
        isImporting={false}
        validationErrors={[]}
        onDownloadTemplate={vi.fn()}
        onFileUpload={vi.fn()}
      />
    );
    expect(screen.getByText('Download Template')).toBeInTheDocument();
  });

  it('calls onDownloadTemplate when clicked', () => {
    const onDownloadTemplate = vi.fn();
    wrap(
      <BulkImportUploadStep
        file={null}
        fileInputRef={fileInputRef}
        isImporting={false}
        validationErrors={[]}
        onDownloadTemplate={onDownloadTemplate}
        onFileUpload={vi.fn()}
      />
    );
    fireEvent.click(screen.getByText('Download Template'));
    expect(onDownloadTemplate).toHaveBeenCalled();
  });

  it('shows default upload prompt when no file', () => {
    wrap(
      <BulkImportUploadStep
        file={null}
        fileInputRef={fileInputRef}
        isImporting={false}
        validationErrors={[]}
        onDownloadTemplate={vi.fn()}
        onFileUpload={vi.fn()}
      />
    );
    expect(screen.getByText('Click to upload or drag and drop')).toBeInTheDocument();
  });

  it('shows file name when file is selected', () => {
    const file = new File(['content'], 'users.xlsx', { type: 'application/vnd.ms-excel' });
    wrap(
      <BulkImportUploadStep
        file={file}
        fileInputRef={fileInputRef}
        isImporting={false}
        validationErrors={[]}
        onDownloadTemplate={vi.fn()}
        onFileUpload={vi.fn()}
      />
    );
    expect(screen.getByText('users.xlsx')).toBeInTheDocument();
  });

  it('shows Select File button', () => {
    wrap(
      <BulkImportUploadStep
        file={null}
        fileInputRef={fileInputRef}
        isImporting={false}
        validationErrors={[]}
        onDownloadTemplate={vi.fn()}
        onFileUpload={vi.fn()}
      />
    );
    expect(screen.getByText('Select File')).toBeInTheDocument();
  });

  it('disables Select File button when importing', () => {
    wrap(
      <BulkImportUploadStep
        file={null}
        fileInputRef={fileInputRef}
        isImporting={true}
        validationErrors={[]}
        onDownloadTemplate={vi.fn()}
        onFileUpload={vi.fn()}
      />
    );
    expect(screen.getByText('Select File')).toBeDisabled();
  });

  it('does not show validation errors when none exist', () => {
    wrap(
      <BulkImportUploadStep
        file={null}
        fileInputRef={fileInputRef}
        isImporting={false}
        validationErrors={[]}
        onDownloadTemplate={vi.fn()}
        onFileUpload={vi.fn()}
      />
    );
    expect(screen.queryByTestId('alert')).toBeNull();
  });

  it('shows validation errors when they exist', () => {
    const errors: ValidationIssue[] = [
      { row: 1, field: 'email', message: 'Invalid email format', severity: 'error' },
      { row: 2, field: 'name', message: 'Name required', severity: 'error' },
    ];
    wrap(
      <BulkImportUploadStep
        file={null}
        fileInputRef={fileInputRef}
        isImporting={false}
        validationErrors={errors}
        onDownloadTemplate={vi.fn()}
        onFileUpload={vi.fn()}
      />
    );
    expect(screen.getByText(/Found 2 validation errors/)).toBeInTheDocument();
  });

  it('shows individual validation error messages', () => {
    const errors: ValidationIssue[] = [
      { row: 3, field: 'email', message: 'Invalid email format', severity: 'error' },
    ];
    wrap(
      <BulkImportUploadStep
        file={null}
        fileInputRef={fileInputRef}
        isImporting={false}
        validationErrors={errors}
        onDownloadTemplate={vi.fn()}
        onFileUpload={vi.fn()}
      />
    );
    expect(screen.getByText(/Row 3/)).toBeInTheDocument();
    expect(screen.getByText(/Invalid email format/)).toBeInTheDocument();
  });
});
