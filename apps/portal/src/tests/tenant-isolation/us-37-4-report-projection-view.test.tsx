import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockGet = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: (...a: unknown[]) => mockGet(...a) } }));

import ReportProjectionView from '@/pages/principal/ReportProjectionView';

/**
 * US-37.4 (BP-REPORT-VIEW-001, FR-011, FR-012): one bounded projection with
 * its consistency chip, cohort statement, source-school attribution and
 * per-currency totals; an unknown or unauthorized projection is a neutral
 * denial; a live page shows no page total.
 */
const base = {
  projection: 'fee-balances',
  version: '1',
  rule_version: 'r1',
  cohort: 'Authorized fee-balances records in 2 school(s) as of 2026-11-01T10:00:00.000Z',
};

function renderAt(projection: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[`/principal/reports/projections/${projection}`]}>
        <Routes>
          <Route path="/principal/reports/projections/:projection" element={<ReportProjectionView />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mockGet.mockReset();
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
});

describe('US-37.4 report projection view', () => {
  it('US-37.4: a network projection attributes rows and lists totals per currency', async () => {
    mockGet.mockResolvedValue({
      data: {
        ...base,
        consistency: { label: 'SNAPSHOT', labels: ['SNAPSHOT'], complete_exact_cohort: true, as_of: '2026-11-01T10:00:00', statement: 'Snapshot of 2026-11-01T10:00:00' },
        result: {
          shape: 'NETWORK',
          rows: [
            { id: 'r1', source_organization_id: 'school-a', currency: 'KES', amount: '100.00', detail: {} },
            { id: 'r2', source_organization_id: 'school-b', currency: 'NGN', amount: '100.00', detail: {} },
          ],
          schools: [
            { source_organization_id: 'school-a', row_count: 1, totals: [{ currency: 'KES', amount: '100.00', row_count: 1 }] },
            { source_organization_id: 'school-b', row_count: 1, totals: [{ currency: 'NGN', amount: '100.00', row_count: 1 }] },
          ],
          totals: [
            { currency: 'KES', amount: '100.00', row_count: 1 },
            { currency: 'NGN', amount: '100.00', row_count: 1 },
          ],
        },
        meta: { consistency: 'SNAPSHOT', complete_cohort: true },
      },
    });
    renderAt('fee-balances');
    expect(await screen.findByText('Snapshot of 2026-11-01 10:00')).toBeInTheDocument();
    expect(screen.getByTestId('cohort-total-KES')).toHaveTextContent('KES 100.00');
    expect(screen.getByTestId('cohort-total-NGN')).toHaveTextContent('NGN 100.00');
    expect(screen.queryByText(/200\.00/)).toBeNull();
    expect(document.querySelector('[data-row-id="r2"]')).toHaveTextContent('school-b');
  });

  it('B1231: the reserved name "templates" is refused here and never reads the report template list', async () => {
    renderAt('templates');
    expect(await screen.findByTestId('state-denied')).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('US-37.4: a live page carries no page total', async () => {
    mockGet.mockResolvedValue({
      data: {
        ...base,
        consistency: { label: 'LIVE', labels: ['LIVE'], complete_exact_cohort: false, as_of: '2026-11-01T10:00:00Z', statement: 'Live view - not a frozen cohort' },
        result: { shape: 'NETWORK_PAGE', rows: [{ id: 'r1', source_organization_id: 'school-a', currency: 'KES', amount: '5.00', detail: {} }] },
        meta: { consistency: 'LIVE_KEYSET', complete_cohort: false, limit: 25, hasMore: false, nextCursor: null },
      },
    });
    renderAt('fee-balances');
    expect(await screen.findByText('Live view')).toBeInTheDocument();
    expect(screen.getByTestId('cohort-total')).toHaveTextContent('No totals');
  });

  it('US-37.4: the minimum aggregate shows per-school counts only', async () => {
    mockGet.mockResolvedValue({
      data: {
        ...base,
        consistency: { label: 'LIVE', labels: ['LIVE'], complete_exact_cohort: false, as_of: '2026-11-01T10:00:00Z', statement: 'Live view - not a frozen cohort' },
        result: { shape: 'MINIMUM_AGGREGATE', schools: [{ source_organization_id: 'school-a', row_count: 7 }] },
        meta: { consistency: 'LIVE_KEYSET', complete_cohort: false },
      },
    });
    renderAt('fee-balances');
    expect(await screen.findByText('school-a')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
  });

  it('US-37.4: unknown or unauthorized projections are the same neutral denial', async () => {
    mockGet.mockRejectedValue(
      new AxiosError('nf', '404', undefined, undefined, {
        status: 404,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { error: { code: 'RESOURCE.NOT_FOUND', message: 'Report not found' } },
      }),
    );
    renderAt('fee-balances');
    expect(await screen.findByTestId('state-denied')).toBeInTheDocument();
  });

  it('US-37.4: an invalid projection name is denied without a request', async () => {
    renderAt('Bad_Name');
    expect(await screen.findByTestId('state-denied')).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
  });
});
