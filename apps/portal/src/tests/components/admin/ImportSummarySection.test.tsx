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

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('date-fns', () => ({
  format: vi.fn((_date: any, _fmt: any) => 'Jan 1, 2024, 12:00 PM'),
}));

import { ImportSummarySection, ImportSummaryBox } from '@/components/admin/ImportSummarySection';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockImportDetails = {
  file_name: 'students.xlsx',
  entity_type: 'student',
  status: 'completed',
  created_at: '2024-01-01T00:00:00Z',
  completed_at: '2024-01-01T00:01:00Z',
  total_records: 100,
  processed_records: 95,
  failed_records: 5,
  file_size: 10240,
};

describe('ImportSummarySection', () => {
  it('renders file name', () => {
    const { getByText } = wrap(
      <ImportSummarySection
        importDetails={mockImportDetails}
        getStatusIcon={() => <span>icon</span>}
        getStatusVariant={() => 'default'}
      />
    );
    expect(getByText('students.xlsx')).toBeTruthy();
  });

  it('renders entity type badge', () => {
    const { getAllByTestId } = wrap(
      <ImportSummarySection
        importDetails={mockImportDetails}
        getStatusIcon={() => <span>icon</span>}
        getStatusVariant={() => 'default'}
      />
    );
    expect(getAllByTestId('badge').length).toBeGreaterThan(0);
  });

  it('renders total records count', () => {
    const { getByText } = wrap(
      <ImportSummarySection
        importDetails={mockImportDetails}
        getStatusIcon={() => <span>icon</span>}
        getStatusVariant={() => 'default'}
      />
    );
    expect(getByText('100')).toBeTruthy();
  });

  it('renders file size in KB', () => {
    const { getByText } = wrap(
      <ImportSummarySection
        importDetails={mockImportDetails}
        getStatusIcon={() => <span>icon</span>}
        getStatusVariant={() => 'default'}
      />
    );
    expect(getByText('10 KB')).toBeTruthy();
  });

  it('renders N/A for null file size', () => {
    const { getByText } = wrap(
      <ImportSummarySection
        importDetails={{ ...mockImportDetails, file_size: null }}
        getStatusIcon={() => <span>icon</span>}
        getStatusVariant={() => 'default'}
      />
    );
    expect(getByText('N/A')).toBeTruthy();
  });
});

describe('ImportSummaryBox', () => {
  it('renders Import Summary heading', () => {
    const { getByText } = wrap(
      <ImportSummaryBox importDetails={mockImportDetails} />
    );
    expect(getByText('Import Summary')).toBeTruthy();
  });

  it('renders total records', () => {
    const { getByText } = wrap(
      <ImportSummaryBox importDetails={mockImportDetails} />
    );
    expect(getByText('100')).toBeTruthy();
  });

  it('renders processed percentage', () => {
    const { getByText } = wrap(
      <ImportSummaryBox importDetails={mockImportDetails} />
    );
    // 95 processed of 100 = 95%
    expect(getByText(/95%/)).toBeTruthy();
  });

  it('shows failed count when > 0', () => {
    const { getByText } = wrap(
      <ImportSummaryBox importDetails={mockImportDetails} />
    );
    expect(getByText('Failed:')).toBeTruthy();
  });

  it('hides failed row when failed_records is 0', () => {
    const { queryByText } = wrap(
      <ImportSummaryBox importDetails={{ ...mockImportDetails, failed_records: 0 }} />
    );
    expect(queryByText('Failed:')).toBeNull();
  });
});
