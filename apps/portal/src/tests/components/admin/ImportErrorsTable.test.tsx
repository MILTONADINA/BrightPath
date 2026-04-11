import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: any) => <div data-testid="tabs">{children}</div>,
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <div data-testid={`tab-trigger-${value}`}>{children}</div>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableCell: ({ children }: any) => <td>{children}</td>,
}));

import { ImportErrorsTable } from '@/components/admin/ImportErrorsTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const baseProps = {
  errors: [],
  totalRecords: 100,
  processedRecords: 90,
  failedRecords: 10,
  onDownloadFailedRows: vi.fn(),
  onReimportFailed: vi.fn(),
  isDownloading: false,
};

describe('ImportErrorsTable', () => {
  it('renders nothing when errors array is empty', () => {
    const { container } = wrap(<ImportErrorsTable {...baseProps} errors={[]} />);
    // Component returns null when no errors
    expect(container.firstChild).toBeNull();
  });

  it('renders error rows when errors are provided', () => {
    const errors = [
      { row: 1, field: 'email', value: 'bad', error: 'Invalid email', reason: 'Format error' },
      { row: 2, field: 'name', value: '', error: 'Required', reason: 'Missing value' },
    ];
    const { getByTestId } = wrap(<ImportErrorsTable {...baseProps} errors={errors} />);
    expect(getByTestId('tabs')).toBeTruthy();
  });

  it('renders download button when errors exist', () => {
    const errors = [{ row: 1, error: 'Some error' }];
    const { getByText } = wrap(<ImportErrorsTable {...baseProps} errors={errors} />);
    expect(getByText(/Download Failed Rows/i)).toBeTruthy();
  });

  it('calls onDownloadFailedRows when download button clicked', () => {
    const onDownloadFailedRows = vi.fn();
    const errors = [{ row: 1, error: 'Some error' }];
    const { getByText } = wrap(
      <ImportErrorsTable {...baseProps} errors={errors} onDownloadFailedRows={onDownloadFailedRows} />
    );
    getByText(/Download Failed Rows/i).click();
    expect(onDownloadFailedRows).toHaveBeenCalled();
  });

  it('calls onReimportFailed when re-import button clicked', () => {
    const onReimportFailed = vi.fn();
    const errors = [{ row: 1, error: 'Some error' }];
    const { getByText } = wrap(
      <ImportErrorsTable {...baseProps} errors={errors} onReimportFailed={onReimportFailed} />
    );
    getByText(/Re-import Failed Records/i).click();
    expect(onReimportFailed).toHaveBeenCalled();
  });

  it('shows error count in tab trigger', () => {
    const errors = [{ row: 1, error: 'Some error' }];
    const { getByTestId } = wrap(<ImportErrorsTable {...baseProps} errors={errors} />);
    expect(getByTestId('tab-trigger-errors').textContent).toContain('1');
  });
});
