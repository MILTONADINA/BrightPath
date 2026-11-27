import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactElement } from 'react';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockDownload = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: (...a: unknown[]) => mockGet(...a), post: (...a: unknown[]) => mockPost(...a) } }));
vi.mock('@/lib/utils/download', () => ({ downloadBlob: (...a: unknown[]) => mockDownload(...a) }));

import AuditSearch from '@/pages/admin/AuditSearch';

/**
 * US-37.1 (BP-AUDIT-SEARCH-001): the school administrator searches only
 * authorized facts, metadata only, with keyset paging, typed errors that keep
 * the filters, a neutral denial (also for tamper) and a snapshot export that
 * restarts on PAGE.SNAPSHOT.EXPIRED.
 */
const fact = (id: string) => ({ id, tenant_id: 't1', school_id: 's1', user_id: 'u1', action: 'UPDATE', resource_type: 'students', resource_id: null, status: 'success', created_at: '2026-11-01T10:00:00Z' });
const page = (ids: string[], nextCursor: string | null) => ({
  data: { data: ids.map(fact), meta: { consistency: 'LIVE_KEYSET', limit: 25, hasMore: nextCursor !== null, nextCursor, complete_cohort: false, integrity: 'UNVERIFIED' } },
});
const failure = (code: string, status: number) =>
  new AxiosError('fail', String(status), undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { success: false, data: null, error: { code, message: 'secret detail about record 42' } },
  });

function renderPage(ui: ReactElement = <AuditSearch />) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);
}

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  mockDownload.mockReset();
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
});

describe('US-37.1 school administrator audit search', () => {
  it('US-37.1: shows metadata rows with a live chip and pages by opaque cursor', async () => {
    mockGet.mockResolvedValueOnce(page(['a1', 'a2'], 'cur-2')).mockResolvedValueOnce(page(['a3'], null));
    renderPage();
    expect(await screen.findByText('Live view')).toBeInTheDocument();
    expect(document.querySelector('[data-row-id="a1"]')).not.toBeNull();
    expect(screen.queryByText(/payload|old_values|ip address/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await waitFor(() => expect(mockGet).toHaveBeenLastCalledWith('/audit/search', { params: { limit: 25, cursor: 'cur-2' } }));
  });

  it('US-37.1: empty reads "No authorized records match"', async () => {
    mockGet.mockResolvedValue(page([], null));
    renderPage();
    expect(await screen.findByText('No authorized records match')).toBeInTheDocument();
  });

  it('US-37.1: a denial is neutral and leaks no server detail', async () => {
    mockGet.mockRejectedValue(failure('FORBIDDEN', 403));
    renderPage();
    expect(await screen.findByTestId('state-denied')).toHaveTextContent('This information is not available to you.');
    expect(screen.queryByText(/record 42/)).toBeNull();
  });

  it('BP-ERROR-CONTRACT-001: a RolesGuard role refusal (registered OPERATION.NOT_PERMITTED) renders the same denied state', async () => {
    mockGet.mockRejectedValue(failure('OPERATION.NOT_PERMITTED', 403));
    renderPage();
    expect(await screen.findByTestId('state-denied')).toHaveTextContent('This information is not available to you.');
    expect(screen.queryByText(/record 42/)).toBeNull();
  });

  it('US-37.1: a tamper detection renders the same neutral denial', async () => {
    mockGet.mockRejectedValue(failure('AUDIT.INTEGRITY.TAMPERED', 409));
    renderPage();
    expect(await screen.findByTestId('state-denied')).toBeInTheDocument();
  });

  it('US-37.1: a typed error keeps the filters and offers a next step', async () => {
    mockGet.mockResolvedValueOnce(page([], null)).mockRejectedValueOnce(failure('VALIDATION.FAILED', 400));
    renderPage();
    await screen.findByText('No authorized records match');
    fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'DELETE' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByTestId('state-error-INVALID_FILTER')).toBeInTheDocument();
    expect(screen.getByLabelText('Action')).toHaveValue('DELETE');
  });

  it('US-37.1: offline says nothing was saved or exported', async () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    mockGet.mockResolvedValue(page([], null));
    renderPage();
    expect(await screen.findByText('You are offline; nothing was saved or exported')).toBeInTheDocument();
  });

  it('US-37.1: snapshot export downloads only a complete cohort, and an expired snapshot restarts with a new intent', async () => {
    mockGet.mockResolvedValueOnce(page(['a1'], null));
    mockPost
      .mockResolvedValueOnce({ data: { id: 'snap-1', scope_kind: 'SCHOOL', as_of: '2026-11-01T10:00:00Z', expires_at: '2026-11-01T10:15:00Z', cohort_count: 1 } })
      .mockResolvedValueOnce({ data: { id: 'snap-2', scope_kind: 'SCHOOL', as_of: '2026-11-01T10:20:00Z', expires_at: '2026-11-01T10:35:00Z', cohort_count: 1 } });
    renderPage();
    await screen.findByText('Live view');
    mockGet.mockRejectedValueOnce(failure('PAGE.SNAPSHOT.EXPIRED', 409));
    fireEvent.click(screen.getByRole('button', { name: 'Export snapshot (CSV)' }));
    expect(await screen.findByTestId('state-error-SNAPSHOT_EXPIRED')).toBeInTheDocument();
    expect(mockDownload).not.toHaveBeenCalled();
    mockGet.mockResolvedValueOnce(page(['a1'], null));
    fireEvent.click(screen.getByRole('button', { name: 'Restart with a new snapshot' }));
    await waitFor(() => expect(mockDownload).toHaveBeenCalledTimes(1));
    const [firstBody, secondBody] = mockPost.mock.calls.map((call) => call[1] as { intent_id: string });
    expect(firstBody.intent_id).not.toEqual(secondBody.intent_id);
  });
});
