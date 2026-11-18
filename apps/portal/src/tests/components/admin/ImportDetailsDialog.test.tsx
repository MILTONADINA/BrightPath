import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

const fetchImportDetails = vi.hoisted(() => vi.fn());
const importQueryWire = vi.hoisted(() => ({ error: null as Error | null, refetch: vi.fn() }));
vi.mock('@/lib/api/imports', () => ({
  fetchImportDetails: (...args: unknown[]) => fetchImportDetails(...args),
}));

vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-query')>();
  return {
    ...actual,
    useQuery: () => ({
      data: null,
      isLoading: false,
      error: importQueryWire.error,
      refetch: importQueryWire.refetch,
    }),
  };
});

vi.mock('@/lib/excel-utils', () => ({ exportTemplateToExcel: vi.fn().mockResolvedValue(undefined) }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner" />,
}));

vi.mock('@/components/admin/ImportSummarySection', () => ({
  ImportSummarySection: () => <div data-testid="import-summary-section" />,
  ImportSummaryBox: () => <div data-testid="import-summary-box" />,
}));

vi.mock('@/components/admin/ImportErrorsTable', () => ({
  ImportErrorsTable: () => <div data-testid="import-errors-table" />,
}));

vi.mock('date-fns', () => ({ format: vi.fn(() => 'Jan 1, 2024') }));

import { ImportDetailsDialog } from '@/components/admin/ImportDetailsDialog';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ImportDetailsDialog', () => {
  beforeEach(() => {
    fetchImportDetails.mockReset().mockResolvedValue(null);
    importQueryWire.error = null;
  });

  it('renders nothing when open is false', () => {
    const { queryByTestId } = wrap(
      <ImportDetailsDialog importId="imp1" open={false} onOpenChange={vi.fn()} />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open is true', () => {
    const { getByTestId } = wrap(
      <ImportDetailsDialog importId="imp1" open={true} onOpenChange={vi.fn()} />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('calls onOpenChange when close button clicked', () => {
    const onOpenChange = vi.fn();
    const { getByText } = wrap(
      <ImportDetailsDialog importId="imp1" open={true} onOpenChange={onOpenChange} />
    );
    getByText('Close').click();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders a retryable failure instead of not-found when the details read fails', async () => {
    importQueryWire.error = new Error('import read failed');
    wrap(<ImportDetailsDialog importId="imp1" open={true} onOpenChange={vi.fn()} />);
    expect(await screen.findByText('Import details unavailable')).toBeInTheDocument();
    expect(screen.queryByText('Import details not found')).toBeNull();
  });
});
