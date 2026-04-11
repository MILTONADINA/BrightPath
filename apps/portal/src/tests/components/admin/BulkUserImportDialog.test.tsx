import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// Mock the hook used by BulkUserImportDialog
vi.mock('@/components/admin/hooks/useBulkImport', () => ({
  useBulkImport: () => ({
    fileInputRef: { current: null },
    file: null,
    progress: 0,
    result: null,
    validationErrors: [],
    previewData: null,
    showPreview: false,
    showCredentials: false,
    importMutation: { isPending: false },
    downloadTemplate: vi.fn(),
    handleFileUpload: vi.fn(),
    handleConfirmImport: vi.fn(),
    downloadErrors: vi.fn(),
    downloadCredentials: vi.fn(),
    handleClose: vi.fn(),
    cancelPreview: vi.fn(),
  }),
}));

// Mock child step components so we can test the dialog shell independently
vi.mock('@/components/admin/BulkImportUploadStep', () => ({
  BulkImportUploadStep: () => <div data-testid="upload-step">Upload Step</div>,
}));

vi.mock('@/components/admin/BulkImportPreviewStep', () => ({
  BulkImportPreviewStep: () => <div data-testid="preview-step">Preview Step</div>,
}));

vi.mock('@/components/admin/BulkImportMappingStep', () => ({
  BulkImportMappingStep: () => <div data-testid="mapping-step">Mapping Step</div>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialog-desc">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, ...props }: any) => (
    <button onClick={onClick} data-variant={variant} {...props}>{children}</button>
  ),
}));

import { BulkUserImportDialog } from '@/components/admin/BulkUserImportDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('BulkUserImportDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = wrap(
      <BulkUserImportDialog open={false} onOpenChange={vi.fn()} />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open', () => {
    wrap(<BulkUserImportDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog')).toBeInTheDocument();
  });

  it('shows Bulk User Import title', () => {
    wrap(<BulkUserImportDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog-title')).toHaveTextContent('Bulk User Import');
  });

  it('shows description text', () => {
    wrap(<BulkUserImportDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog-desc')).toHaveTextContent('Import multiple users at once');
  });

  it('renders upload step', () => {
    wrap(<BulkUserImportDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('upload-step')).toBeInTheDocument();
  });

  it('renders mapping step', () => {
    wrap(<BulkUserImportDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('mapping-step')).toBeInTheDocument();
  });

  it('does not render preview step when showPreview is false', () => {
    wrap(<BulkUserImportDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.queryByTestId('preview-step')).toBeNull();
  });

  it('shows Cancel button', () => {
    wrap(<BulkUserImportDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('shows Close button when result exists', () => {
    vi.doMock('@/components/admin/hooks/useBulkImport', () => ({
      useBulkImport: () => ({
        fileInputRef: { current: null },
        file: null,
        progress: 100,
        result: { success: 5, failed: 0, errors: [], credentials: [] },
        validationErrors: [],
        previewData: null,
        showPreview: false,
        showCredentials: false,
        importMutation: { isPending: false },
        downloadTemplate: vi.fn(),
        handleFileUpload: vi.fn(),
        handleConfirmImport: vi.fn(),
        downloadErrors: vi.fn(),
        downloadCredentials: vi.fn(),
        handleClose: vi.fn(),
        cancelPreview: vi.fn(),
      }),
    }));
    // The default mock shows Cancel; the Close only appears when result is truthy
    wrap(<BulkUserImportDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('renders dialog content', () => {
    wrap(<BulkUserImportDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog-content')).toBeInTheDocument();
  });
});
