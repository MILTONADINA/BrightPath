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

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => <span data-variant={variant} {...props}>{children}</span>,
}));

import { BulkImportPreviewStep } from '@/components/admin/BulkImportPreviewStep';
import type { PreviewData } from '@/components/admin/hooks/useBulkImport';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const cleanPreview: PreviewData = {
  validUsers: [
    { email: 'a@b.com', first_name: 'Alice', last_name: 'A', role: 'teacher' },
    { email: 'b@c.com', first_name: 'Bob', last_name: 'B', role: 'student' },
  ],
  validationIssues: [],
  principalExists: false,
  principalInImport: false,
};

describe('BulkImportPreviewStep', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <BulkImportPreviewStep
        previewData={cleanPreview}
        onConfirmImport={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('shows Import Preview heading', () => {
    wrap(
      <BulkImportPreviewStep
        previewData={cleanPreview}
        onConfirmImport={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    expect(screen.getByText('Import Preview')).toBeInTheDocument();
  });

  it('shows users ready badge', () => {
    wrap(
      <BulkImportPreviewStep
        previewData={cleanPreview}
        onConfirmImport={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    expect(screen.getByText('2 users ready')).toBeInTheDocument();
  });

  it('shows Confirm & Import button', () => {
    wrap(
      <BulkImportPreviewStep
        previewData={cleanPreview}
        onConfirmImport={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    expect(screen.getByText('Confirm & Import')).toBeInTheDocument();
  });

  it('enables Confirm button when no errors', () => {
    wrap(
      <BulkImportPreviewStep
        previewData={cleanPreview}
        onConfirmImport={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    const btn = screen.getByText('Confirm & Import').closest('button');
    expect(btn).not.toBeDisabled();
  });

  it('disables Confirm button when errors exist', () => {
    const previewWithErrors: PreviewData = {
      ...cleanPreview,
      validationIssues: [{ row: 1, field: 'email', message: 'Invalid', severity: 'error' }],
    };
    wrap(
      <BulkImportPreviewStep
        previewData={previewWithErrors}
        onConfirmImport={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    const btn = screen.getByText('Confirm & Import').closest('button');
    expect(btn).toBeDisabled();
  });

  it('calls onConfirmImport when clicked', () => {
    const onConfirmImport = vi.fn();
    wrap(
      <BulkImportPreviewStep
        previewData={cleanPreview}
        onConfirmImport={onConfirmImport}
        onCancel={vi.fn()}
      />
    );
    fireEvent.click(screen.getByText('Confirm & Import'));
    expect(onConfirmImport).toHaveBeenCalled();
  });

  it('calls onCancel when Cancel is clicked', () => {
    const onCancel = vi.fn();
    wrap(
      <BulkImportPreviewStep
        previewData={cleanPreview}
        onConfirmImport={vi.fn()}
        onCancel={onCancel}
      />
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onCancel).toHaveBeenCalled();
  });

  it('shows validation issues alert when issues exist', () => {
    const previewWithIssues: PreviewData = {
      ...cleanPreview,
      validationIssues: [
        { row: 2, field: 'email', message: 'Invalid email', severity: 'error' },
      ],
    };
    wrap(
      <BulkImportPreviewStep
        previewData={previewWithIssues}
        onConfirmImport={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    expect(screen.getByTestId('alert')).toBeInTheDocument();
  });

  it('shows valid users count', () => {
    wrap(
      <BulkImportPreviewStep
        previewData={cleanPreview}
        onConfirmImport={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    expect(screen.getByText('Valid Users')).toBeInTheDocument();
  });

  it('shows Errors count section', () => {
    wrap(
      <BulkImportPreviewStep
        previewData={cleanPreview}
        onConfirmImport={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    expect(screen.getByText('Errors')).toBeInTheDocument();
  });

  it('shows principal conflict alert when principal already exists', () => {
    const principalConflict: PreviewData = {
      ...cleanPreview,
      principalExists: true,
      principalInImport: true,
    };
    wrap(
      <BulkImportPreviewStep
        previewData={principalConflict}
        onConfirmImport={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    expect(screen.getByText(/principal already exists/)).toBeInTheDocument();
  });

  it('shows error count and warning count in alert', () => {
    const previewWithMixed: PreviewData = {
      ...cleanPreview,
      validationIssues: [
        { row: 1, field: 'email', message: 'Bad email', severity: 'error' },
        { row: 2, field: 'phone', message: 'Bad phone', severity: 'warning' },
      ],
    };
    wrap(
      <BulkImportPreviewStep
        previewData={previewWithMixed}
        onConfirmImport={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    expect(screen.getByText(/Found 1 errors and 1 warnings/)).toBeInTheDocument();
  });
});
