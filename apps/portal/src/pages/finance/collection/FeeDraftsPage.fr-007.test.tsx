/**
 * FR-007 (BP-GLOBAL-AC-008/009): every collection screen has loading, empty,
 * error-with-request-id, offline, denied/disabled and conflict states, is
 * keyboard operable and names its controls for screen readers. The fixtures
 * are the declared fee-policy row and page (`data` / `meta`).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

const online = { value: true };
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

const api = vi.hoisted(() => ({
  listFeePolicies: vi.fn(),
  listPublishedVersions: vi.fn(),
  publishFeeDraft: vi.fn(),
  createFeeDraft: vi.fn(),
  updateFeeDraft: vi.fn(),
}));
vi.mock('./collection-api', () => api);
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ grantSchools: [] }) }));
vi.mock('./fee-choices-api', () => ({
  readFeeChoices: async () => ({
    schools: [], academic_years: [], terms: [], grade_levels: [], fee_structures: [],
  }),
}));

import FeeDraftsPage from './FeeDraftsPage';

const draft = {
  id: 'd1',
  tenant_id: 't1',
  policy_id: 'd1',
  status: 'draft' as const,
  revision: 3,
  version_no: null,
  organization_id: 'Leaf School',
  academic_year_id: 'ay-2026',
  name: 'Tuition',
  cohort_grade_level_id: null,
  cohort_all_grades: true,
  currency: 'KES',
  due_rule: 'day_of_month' as const,
  due_offset: 10,
  discount_precedence: ['sibling'],
  fee_structure_ids: ['fs-1'],
  lines: [],
  created_by: 'u1',
  updated_by: 'u1',
  published_by: null,
  published_at: null,
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
};

const page = (rows: unknown[]) => ({
  data: rows,
  meta: { total: rows.length, limit: 25, hasMore: false, nextCursor: null },
});

const httpError = (status: number, code: string, requestId = 'req-123') => ({
  response: { status, data: { error: { code } }, headers: { 'x-request-id': requestId } },
});

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  online.value = true;
  Object.values(api).forEach((fn) => fn.mockReset());
  api.listPublishedVersions.mockResolvedValue(page([]));
});

describe('FR-007 FeeDraftsPage states', () => {
  it('shows a named loading state, then an empty state', async () => {
    let resolve!: (v: unknown) => void;
    api.listFeePolicies.mockReturnValue(new Promise((r) => (resolve = r)));
    wrap(<FeeDraftsPage />);
    expect(screen.getByRole('status', { name: 'Loading fee drafts' })).toBeInTheDocument();
    resolve(page([]));
    expect(await screen.findByText('No fee drafts yet')).toBeInTheDocument();
  });

  it('shows an error with the request id for support', async () => {
    api.listFeePolicies.mockRejectedValue(httpError(500, 'INTERNAL', 'req-abc'));
    wrap(<FeeDraftsPage />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load');
    expect(alert).toHaveTextContent('req-abc');
  });

  it('shows denied and disabled states without a retry action', async () => {
    api.listFeePolicies.mockRejectedValue(httpError(403, 'FORBIDDEN'));
    const { unmount } = wrap(<FeeDraftsPage />);
    const denied = await screen.findByRole('alert');
    expect(denied).toHaveTextContent('Not permitted');
    expect(within(denied).queryByRole('button')).toBeNull();
    unmount();
    api.listFeePolicies.mockRejectedValue(httpError(503, 'RELEASE_AUTHORITY_UNAVAILABLE'));
    wrap(<FeeDraftsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Not enabled');
  });

  it('shows the offline banner and disables every action; nothing is sent', async () => {
    online.value = false;
    api.listFeePolicies.mockResolvedValue(page([draft]));
    wrap(<FeeDraftsPage />);
    expect(screen.getByText('You are offline')).toBeInTheDocument();
    expect(screen.getByText(/Nothing is saved, queued or sent/)).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: /Tuition/ }));
    expect(screen.getByRole('button', { name: 'Publish version' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Edit draft' })).toBeDisabled();
    expect(api.publishFeeDraft).not.toHaveBeenCalled();
  });

  it('shows the declared scope summary and the freeze warning in the publish dialog', async () => {
    api.listFeePolicies.mockResolvedValue(page([draft]));
    wrap(<FeeDraftsPage />);
    await userEvent.click(await screen.findByRole('button', { name: /Tuition/ }));
    expect(screen.getAllByText('Draft revision 3').length).toBeGreaterThan(0);
    expect(screen.getByText('All grade levels')).toBeInTheDocument();
    expect(screen.getByText('Day of month: 10')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Publish version' }));
    const dialog = await screen.findByRole('dialog', { name: 'Publish this fee version?' });
    expect(dialog).toHaveTextContent('Publishing freezes Tuition for the ay-2026 academic year.');
    expect(dialog).toHaveTextContent('This version will be frozen');
    expect(dialog).toHaveTextContent('Existing invoices do not change.');
  });

  it('keeps the publish dialog open with Not permitted when the preparer is refused', async () => {
    api.listFeePolicies.mockResolvedValue(page([draft]));
    api.publishFeeDraft.mockRejectedValue(httpError(403, 'FINANCE.SEPARATION_OF_DUTIES', 'req-drafter'));
    wrap(<FeeDraftsPage />);
    await userEvent.click(await screen.findByRole('button', { name: /Tuition/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Publish version' }));
    const dialog = await screen.findByRole('dialog', { name: 'Publish this fee version?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Publish and freeze' }));
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('Not permitted');
    expect(alert).toHaveTextContent('req-drafter');
    expect(api.publishFeeDraft).toHaveBeenCalledWith(expect.any(String), draft.id, draft.revision);
    expect(screen.queryByText(/^Version \d+ published and frozen\.$/)).toBeNull();
  });

  it('shows the conflict state when another session already published', async () => {
    api.listFeePolicies.mockResolvedValue(page([draft]));
    api.publishFeeDraft.mockRejectedValue(httpError(409, 'FINANCE.FEE.PUBLISH_CONFLICT', 'req-409'));
    wrap(<FeeDraftsPage />);
    await userEvent.click(await screen.findByRole('button', { name: /Tuition/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Publish version' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Publish and freeze' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Changed by someone else');
    expect(alert).toHaveTextContent('req-409');
    expect(screen.getByRole('button', { name: 'Publish and freeze' })).toBeDisabled();
  });

  it('blocks publication and editing when the row is already a published version', async () => {
    api.listFeePolicies.mockResolvedValue(
      page([{ ...draft, status: 'published', version_no: 1, published_at: '2026-11-02T00:00:00Z' }]),
    );
    wrap(<FeeDraftsPage />);
    await userEvent.click(await screen.findByRole('button', { name: /Tuition/ }));
    expect(screen.getAllByText('Published version 1').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Publish version' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Edit draft' })).toBeDisabled();
  });

  it('is operable by keyboard alone', async () => {
    api.listFeePolicies.mockResolvedValue(page([draft]));
    wrap(<FeeDraftsPage />);
    await screen.findByRole('button', { name: /Tuition/ });
    const user = userEvent.setup();
    await user.tab();
    expect(screen.getByRole('button', { name: 'New fee draft' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: /Tuition/ })).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Edit draft' })).toBeInTheDocument());
  });

  it('validates the editor without defaulting any scope field', async () => {
    api.listFeePolicies.mockResolvedValue(page([]));
    wrap(<FeeDraftsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'New fee draft' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save draft' })).toBeEnabled());
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(screen.getByText('Fee name is required.')).toBeInTheDocument();
    expect(screen.getByText('Academic year is required.')).toBeInTheDocument();
    expect(screen.getByText('Currency code (3 letters) is required.')).toBeInTheDocument();
    expect(screen.getByText('List the discount order.')).toBeInTheDocument();
    expect(screen.getByText('List at least one fee structure.')).toBeInTheDocument();
    expect(api.createFeeDraft).not.toHaveBeenCalled();
  });
});
