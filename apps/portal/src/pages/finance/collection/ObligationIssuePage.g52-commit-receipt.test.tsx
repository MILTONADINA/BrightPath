/**
 * PREFLIGHT G5.2 (checklist Gate 5: "'Saved' requires a server receipt") for
 * the obligation issuance from a published fee version (BP-INVOICE-ISSUE-001):
 *
 * - nothing says \"issued\" or shows a batch before the server's 2xx;
 * - a dropped network or a 5xx is \"Not confirmed yet\", never issued, and the
 *   retry (\"Check again\") sends the same intent id;
 * - the parent (the page's batch parameter) hears about the issued batch after
 *   the 2xx, also on the retry path.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const online = { value: true };
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

const api = vi.hoisted(() => ({
  getFeePolicy: vi.fn(),
  issueObligationBatch: vi.fn(),
  resumeObligationBatch: vi.fn(),
  getObligationBatch: vi.fn(),
  listObligationItems: vi.fn(),
}));
vi.mock('./collection-api', () => api);

import ObligationIssuePage from './ObligationIssuePage';

const version = {
  id: 'v1',
  tenant_id: 't1',
  policy_id: 'p1',
  status: 'published' as const,
  revision: 2,
  version_no: 1,
  organization_id: 'org-1',
  academic_year_id: '2026',
  name: 'Tuition',
  cohort_grade_level_id: null,
  cohort_all_grades: true,
  academic_year_name: '2026',
  cohort_grade_level_name: null,
  school_name: 'Hill School',
  currency: 'KES',
  due_rule: 'day_of_month' as const,
  due_offset: 10,
  discount_precedence: ['sibling'],
  fee_structure_ids: ['fs-1'],
  lines: [],
  created_by: 'u1',
  updated_by: 'u1',
  published_by: 'u2',
  published_at: '2026-11-02T00:00:00Z',
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-02T00:00:00Z',
};

const batch = {
  id: 'b1',
  organization_id: 'org-1',
  fee_policy_version_id: 'v1',
  academic_year_id: '2026',
  term_id: null,
  currency: 'KES',
  issue_date: '2026-11-03',
  due_date: '2026-11-13',
  item_count: 3,
  status: 'running' as const,
  counts: { pending: 1, issued: 1, refused: 1 },
  settled: false as const,
};

const itemsPage = { data: [], next_cursor: null, complete: true };

const networkDrop = () => Object.assign(new Error('Network Error'), { isAxiosError: true });
const serverError = () => Object.assign(new Error('bad gateway'), {
  isAxiosError: true,
  response: { status: 502, data: {} },
});

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/finance/collection/issue?version=v1']}>
        <ObligationIssuePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  online.value = true;
  Object.values(api).forEach((fn) => fn.mockReset());
  api.getFeePolicy.mockResolvedValue(version);
  api.getObligationBatch.mockResolvedValue(batch);
  api.listObligationItems.mockResolvedValue(itemsPage);
});

describe('G5.2 obligation issuance: issued only with the server receipt', () => {
  it('shows no issued batch while the issue awaits its 2xx, then the batch the parent opens', async () => {
    const user = userEvent.setup();
    const reply = deferred<typeof batch>();
    api.issueObligationBatch.mockReturnValueOnce(reply.promise);
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Issue invoices from this version' }));

    expect(await screen.findByRole('button', { name: 'Issuing…' })).toBeDisabled();
    expect(screen.getByTestId('collection-pending')).toBeInTheDocument();
    expect(api.getObligationBatch).not.toHaveBeenCalled();
    await act(async () => { reply.resolve(batch); });
    await waitFor(() => expect(api.getObligationBatch).toHaveBeenCalledWith('b1'));
  });

  it.each([
    ['a network drop with no response', networkDrop],
    ['a 5xx answer', serverError],
  ])('%s is not confirmed, never issued, and the retry reuses the intent and opens the batch', async (_label, failure) => {
    const user = userEvent.setup();
    api.issueObligationBatch.mockRejectedValueOnce(failure()).mockResolvedValueOnce(batch);
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Issue invoices from this version' }));

    expect(await screen.findByText('Not confirmed yet')).toBeInTheDocument();
    expect(api.getObligationBatch).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Check again' }));

    await waitFor(() => expect(api.getObligationBatch).toHaveBeenCalledWith('b1'));
    expect(api.issueObligationBatch).toHaveBeenCalledTimes(2);
    expect(api.issueObligationBatch.mock.calls[1][0]).toBe(api.issueObligationBatch.mock.calls[0][0]);
    expect(api.issueObligationBatch.mock.calls[1][1]).toBe('v1');
  });
});
