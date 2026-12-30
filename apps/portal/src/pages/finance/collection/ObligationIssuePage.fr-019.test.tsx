/**
 * FR-019 (BP-INVOICE-ISSUE-001): the issue screen reads a fee-policy row
 * through the declared read, issues only from a published version, and shows
 * the batch's declared counts beside the separate per-learner item page.
 * Creation and resumption are the declared operations, not a second create.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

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

const itemsPage = {
  data: [
    {
      id: 'i1',
      sequence: 1,
      item_intent_id: 'x1',
      student_id: 'st1',
      outcome: 'issued' as const,
      refusal_reason: null,
      invoice_id: 'inv1',
      amount: '1500.00',
      currency: 'KES',
    },
    {
      id: 'i2',
      sequence: 2,
      item_intent_id: 'x2',
      student_id: 'st2',
      outcome: 'refused' as const,
      refusal_reason: 'missing_currency',
      invoice_id: null,
      amount: null,
      currency: null,
    },
  ],
  next_cursor: null,
  complete: true,
};

function wrap(ui: ReactNode, entry: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  online.value = true;
  Object.values(api).forEach((fn) => fn.mockReset());
});

describe('FR-019 issue obligations', () => {
  it('reads the version through the declared fee-policy read and issues from it', async () => {
    api.getFeePolicy.mockResolvedValue(version);
    api.issueObligationBatch.mockResolvedValue(batch);
    wrap(<ObligationIssuePage />, '/finance/collection/issue?version=v1');

    expect(await screen.findByText('Fee version 1 (frozen)')).toBeInTheDocument();
    expect(api.getFeePolicy).toHaveBeenCalledWith('v1');
    expect(screen.getByText('All grade levels')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Issue invoices from this version' }));
    expect(api.issueObligationBatch).toHaveBeenCalledTimes(1);
    expect(api.issueObligationBatch.mock.calls[0][1]).toBe('v1');
  });

  it('refuses to issue from a draft revision', async () => {
    api.getFeePolicy.mockResolvedValue({ ...version, status: 'draft', version_no: null });
    wrap(<ObligationIssuePage />, '/finance/collection/issue?version=v1');
    expect(await screen.findByText('Draft fee revision')).toBeInTheDocument();
    expect(screen.getByText(/Publish it before issuing invoices/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Issue invoices from this version' })).toBeDisabled();
  });

  it('shows the declared counts with the separate item page and resumes through its own route', async () => {
    api.getObligationBatch.mockResolvedValue(batch);
    api.listObligationItems.mockResolvedValue(itemsPage);
    api.resumeObligationBatch.mockResolvedValue({
      ...batch,
      status: 'completed',
      counts: { pending: 0, issued: 2, refused: 1 },
    });
    wrap(<ObligationIssuePage />, '/finance/collection/issue?batch=b1');

    expect(await screen.findByText(/Learners in list: 3/)).toBeInTheDocument();
    expect(screen.getByText(/Not finished: 1/)).toBeInTheDocument();
    expect(screen.getByText('st1')).toBeInTheDocument();
    expect(screen.getByText('Not issued: no currency set for this fee.')).toBeInTheDocument();
    expect(api.getObligationBatch).toHaveBeenCalledWith('b1');
    expect(api.listObligationItems).toHaveBeenCalledWith('b1', null);

    await userEvent.click(screen.getByRole('button', { name: 'Resume 1 unfinished items' }));
    expect(api.resumeObligationBatch).toHaveBeenCalledTimes(1);
    expect(api.resumeObligationBatch.mock.calls[0][1]).toBe('b1');
    expect(api.issueObligationBatch).not.toHaveBeenCalled();
  });

  it('NOT_PROVEN: the declared batch read returns counts only, so learners come from the item page', async () => {
    api.getObligationBatch.mockResolvedValue(batch);
    api.listObligationItems.mockResolvedValue({ data: [], next_cursor: null, complete: true });
    wrap(<ObligationIssuePage />, '/finance/collection/issue?batch=b1');
    expect(await screen.findByText('No learner results yet')).toBeInTheDocument();
    expect(Object.keys(batch)).not.toContain('items');
  });

  it('FR-019 offers the year terms only when a line needs one, and sends the chosen term', async () => {
    api.getFeePolicy.mockResolvedValue({
      ...version,
      requires_term: true,
      term_choices: [
        { id: 't1', name: 'Term 1' },
        { id: 't2', name: 'Term 2' },
      ],
    });
    api.issueObligationBatch.mockResolvedValue(batch);
    wrap(<ObligationIssuePage />, '/finance/collection/issue?version=v1');

    const button = await screen.findByRole('button', { name: 'Issue invoices from this version' });
    expect(button).toBeDisabled();
    await userEvent.click(screen.getByRole('combobox', { name: /Term/ }));
    await userEvent.click(screen.getByRole('option', { name: 'Term 2' }));
    await userEvent.click(button);
    expect(api.issueObligationBatch).toHaveBeenCalledWith(expect.any(String), 'v1', 't2');
  });

  it('FR-019 sends no term and offers none when no line needs one', async () => {
    api.getFeePolicy.mockResolvedValue({ ...version, requires_term: false, term_choices: [] });
    api.issueObligationBatch.mockResolvedValue(batch);
    wrap(<ObligationIssuePage />, '/finance/collection/issue?version=v1');

    await userEvent.click(
      await screen.findByRole('button', { name: 'Issue invoices from this version' })
    );
    expect(screen.queryByRole('combobox', { name: /Term/ })).not.toBeInTheDocument();
    expect(api.issueObligationBatch).toHaveBeenCalledWith(expect.any(String), 'v1', undefined);
  });
});
