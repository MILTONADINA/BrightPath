import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/excel-utils', () => ({
  exportToExcel: vi.fn().mockResolvedValue(undefined)
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() })
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...props}>{children}</button>
  )
}));

import { CSVExportButton } from '@/components/csv/CSVExportButton';
vi.mock('@/lib/release/clientRowExport', () => ({ CLIENT_ROW_EXPORT_ADMITTED: true }));

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockData = [{ id: '1', name: 'Student A' }, { id: '2', name: 'Student B' }];

describe('CSVExportButton', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <CSVExportButton data={mockData} filename="students" entityType="students" />
    );
    expect(container).toBeTruthy();
  });

  it('renders "Export to Excel" button text', () => {
    const { getByText } = wrap(
      <CSVExportButton data={mockData} filename="students" entityType="students" />
    );
    expect(getByText('Export to Excel')).toBeTruthy();
  });

  it('button is disabled when data is empty', () => {
    const { getByTestId } = wrap(
      <CSVExportButton data={[]} filename="students" entityType="students" />
    );
    expect(getByTestId('button')).toHaveProperty('disabled', true);
  });

  it('button is enabled when data is provided', () => {
    const { getByTestId } = wrap(
      <CSVExportButton data={mockData} filename="students" entityType="students" />
    );
    expect(getByTestId('button')).toHaveProperty('disabled', false);
  });

  it('calls exportToExcel on click', async () => {
    const { exportToExcel } = await import('@/lib/excel-utils');
    const { getByTestId } = wrap(
      <CSVExportButton data={mockData} filename="students" entityType="students" />
    );
    fireEvent.click(getByTestId('button'));
    await waitFor(() => {
      expect(exportToExcel).toHaveBeenCalledWith(mockData, 'students', 'students');
    });
  });
});
