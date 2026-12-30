import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import FeeDraftsPage from '@/pages/finance/collection/FeeDraftsPage';
import FeeItemsPage from '@/pages/finance/collection/FeeItemsPage';
import type { FeePolicyVersion } from '@/pages/finance/collection/collection-types';
import type { FeeItem } from '@/pages/finance/collection/fee-item-types';
import { NEXT_STRUCTURE, NEXT_YEAR, SCHOOL, STRUCTURE, YEAR } from './fee-choice-doubles';
import { LEAVE_PROBE_NAME, renderWithLeaveProbe } from './guarded-screen-harness';

const api = vi.hoisted(() => ({
  listFeePolicies: vi.fn(),
  listPublishedVersions: vi.fn(),
  createFeeDraft: vi.fn(),
  updateFeeDraft: vi.fn(),
}));
const items = vi.hoisted(() => ({
  listFeeItems: vi.fn(),
  createFeeItem: vi.fn(),
  supersedeFeeItem: vi.fn(),
}));
vi.mock('@/pages/finance/collection/collection-api', () => api);
vi.mock('@/pages/finance/collection/fee-item-api', () => items);
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/contexts/AuthContext', async () => (await import('./fee-choice-doubles')).auth);
vi.mock('@/lib/api/backend-api-client', async () => (await import('./fee-choice-doubles')).api);
vi.mock(
  '@/lib/api/academic-list-pages',
  async () => (await import('./fee-choice-doubles')).academic
);
vi.mock(
  '@/lib/api/financial/fee-structure-pages',
  async () => (await import('./fee-choice-doubles')).structures
);
const draft: FeePolicyVersion = {
  id: 'draft-1',
  tenant_id: 'tenant-1',
  policy_id: 'draft-1',
  status: 'draft',
  revision: 1,
  version_no: null,
  organization_id: SCHOOL,
  academic_year_id: YEAR,
  name: 'Tuition',
  cohort_grade_level_id: null,
  cohort_all_grades: true,
  currency: 'KES',
  due_rule: 'day_of_month',
  due_offset: 10,
  discount_precedence: ['sibling'],
  fee_structure_ids: [STRUCTURE],
  lines: [],
  created_by: 'actor',
  updated_by: 'actor',
  published_by: null,
  published_at: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
};
const item: FeeItem = {
  id: 'item-1',
  item_key: 'lineage-1',
  version: 1,
  status: 'current',
  supersedes_id: null,
  organization_id: SCHOOL,
  academic_year_id: YEAR,
  term_id: null,
  cohort_grade_level_id: SCHOOL,
  name: 'Tuition',
  category: 'tuition',
  amount: '1000.00',
  currency: 'KES',
  due_rule: 'day_of_month',
  due_offset: 10,
};
function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
function page(kind: 'draft' | 'item') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  renderWithLeaveProbe(
    <QueryClientProvider client={client}>
      {kind === 'draft' ? <FeeDraftsPage /> : <FeeItemsPage />}
    </QueryClientProvider>
  );
}
function change(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
/** Picks a year once its list has answered. */
async function chooseYear(id: string, name: string) {
  await screen.findByRole('option', { name });
  change(/Academic year/, id);
}
async function chooseStructure(name: RegExp) {
  const field = screen.getByRole('combobox', { name: /^Fee structures/ });
  await waitFor(() => expect(field).toBeEnabled());
  fireEvent.mouseDown(field);
  fireEvent.click(await screen.findByRole('option', { name }));
}
/** Save works once the editor's lists have answered. */
async function saveDraft() {
  const button = screen.getByRole('button', { name: 'Save draft' });
  await waitFor(() => expect(button).toBeEnabled());
  await screen.findByRole('button', { name: /levy/ });
  fireEvent.click(button);
}
async function retained() {
  await waitFor(() =>
    expect(screen.getByLabelText(/^Fee name/)).toHaveValue('Newer unsaved input')
  );
  expect(screen.getByLabelText(/^Fee name/)).toBeEnabled();
  fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
  expect(await screen.findByRole('dialog', { name: 'Leave this page?' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByLabelText(/^Fee name/)).toHaveValue('Newer unsaved input');
}
beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset());
  Object.values(items).forEach((fn) => fn.mockReset());
  api.listFeePolicies.mockResolvedValue({
    data: [draft],
    meta: { hasMore: false, nextCursor: null },
  });
  api.listPublishedVersions.mockResolvedValue({
    data: [],
    meta: { hasMore: false, nextCursor: null },
  });
  items.listFeeItems.mockResolvedValue({ data: [item], next_cursor: null, complete: true });
});

describe('R4 real fee pages retain newer generations on save completion', () => {
  it('retains an immutable year edited during create as a new draft, not an ignored update field', async () => {
    const pending = deferred<FeePolicyVersion>();
    api.createFeeDraft
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce({ ...draft, id: 'new-year', academic_year_id: NEXT_YEAR });
    page('draft');
    await screen.findByRole('button', { name: /Tuition Draft revision/ });
    fireEvent.click(screen.getByRole('button', { name: 'New fee draft' }));
    change(/^Fee name/, 'Newer unsaved input');
    await chooseYear(YEAR, '2026');
    change(/Currency code/, 'KES');
    change(/Discount order/, 'sibling');
    await chooseStructure(/Tuition levy/);
    await saveDraft();
    expect(api.createFeeDraft).toHaveBeenCalledTimes(1);
    change(/Academic year/, NEXT_YEAR);
    await act(async () => pending.resolve(draft));
    await retained();
    expect(screen.getByLabelText(/Academic year/)).toBeEnabled();
    expect(screen.getByLabelText(/Academic year/)).toHaveValue(NEXT_YEAR);
    // Another year has other fees: the earlier choice is cleared.
    await chooseStructure(/Next levy/);
    await saveDraft();
    await waitFor(() => expect(api.createFeeDraft).toHaveBeenCalledTimes(2));
    expect(api.createFeeDraft).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.objectContaining({
        academic_year_id: NEXT_YEAR,
        fee_structure_ids: [NEXT_STRUCTURE],
      })
    );
    expect(api.updateFeeDraft).not.toHaveBeenCalled();
  });

  it('keeps newer draft edits mounted when the receipt-triggered list refresh fails', async () => {
    const pending = deferred<FeePolicyVersion>();
    api.updateFeeDraft.mockReturnValueOnce(pending.promise);
    page('draft');
    fireEvent.click(await screen.findByRole('button', { name: /Tuition Draft revision/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit draft' }));
    change(/^Fee name/, 'Sent generation');
    await saveDraft();
    change(/^Fee name/, 'Newer unsaved input');
    api.listFeePolicies.mockRejectedValue(new Error('List refresh unavailable'));
    await act(async () => pending.resolve({ ...draft, revision: 2 }));
    await waitFor(() => expect(api.listFeePolicies).toHaveBeenCalledTimes(2));
    await retained();
  });

  it.each(['create', 'edit'] as const)(
    'retains %s draft edits and saves again against the received revision',
    async (mode) => {
      const pending = deferred<FeePolicyVersion>();
      const saved = { ...draft, revision: mode === 'create' ? 1 : 2, name: 'Sent generation' };
      const save = mode === 'create' ? api.createFeeDraft : api.updateFeeDraft;
      save.mockReturnValueOnce(pending.promise);
      api.updateFeeDraft.mockResolvedValueOnce({
        ...saved,
        revision: saved.revision + 1,
        name: 'Newer unsaved input',
      });
      page('draft');
      await screen.findByRole('button', { name: /Tuition Draft revision/ });
      if (mode === 'edit') {
        fireEvent.click(screen.getByRole('button', { name: /Tuition Draft revision/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Edit draft' }));
      } else {
        fireEvent.click(screen.getByRole('button', { name: 'New fee draft' }));
        await chooseYear(YEAR, '2026');
        change(/Currency code/, 'KES');
        change(/Discount order/, 'sibling');
        await chooseStructure(/Tuition levy/);
      }
      change(/^Fee name/, 'Sent generation');
      await saveDraft();
      expect(save).toHaveBeenCalledTimes(1);
      expect(screen.getByLabelText(/^Fee name/)).toBeEnabled();
      change(/^Fee name/, 'Newer unsaved input');
      // A fresh list response must not remount the editor by revision either.
      api.listFeePolicies.mockResolvedValue({
        data: [saved],
        meta: { hasMore: false, nextCursor: null },
      });
      await act(async () => pending.resolve(saved));
      expect(
        await screen.findByText(
          `Draft saved as revision ${saved.revision}. Newer edits are not saved.`
        )
      ).toBeInTheDocument();
      await retained();
      fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
      await waitFor(() =>
        expect(api.updateFeeDraft).toHaveBeenLastCalledWith(
          expect.any(String),
          saved.id,
          saved.revision,
          expect.objectContaining({ name: 'Newer unsaved input' })
        )
      );
      await waitFor(() => expect(screen.queryByLabelText(/^Fee name/)).toBeNull());
      expect(api.createFeeDraft).toHaveBeenCalledTimes(mode === 'create' ? 1 : 0);
    }
  );

  it('retains superseding fee-item edits and uses the newly saved version next time', async () => {
    const pending = deferred<FeeItem>();
    const saved = {
      ...item,
      id: 'item-2',
      version: 2,
      supersedes_id: item.id,
      name: 'Sent generation',
    };
    items.supersedeFeeItem
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce({ ...saved, id: 'item-3', version: 3 });
    page('item');
    fireEvent.click(await screen.findByRole('button', { name: /Tuition Version 1/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Supersede with a new version' }));
    change(/^Fee name/, 'Sent generation');
    // Save works once the editor's lists have answered.
    await screen.findByDisplayValue('Hill School');
    await screen.findByRole('option', { name: '2026' });
    await screen.findByRole('option', { name: 'Grade 7' });
    const save = screen.getByRole('button', { name: 'Save new version' });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    expect(items.supersedeFeeItem).toHaveBeenCalledTimes(1);
    change(/^Fee name/, 'Newer unsaved input');
    items.listFeeItems.mockResolvedValue({
      data: [{ ...item, status: 'superseded' }, saved],
      next_cursor: null,
      complete: true,
    });
    await act(async () => pending.resolve(saved));
    expect(
      await screen.findByText('Fee item saved as version 2. Newer edits are not saved.')
    ).toBeInTheDocument();
    await retained();
    fireEvent.click(screen.getByRole('button', { name: 'Save new version' }));
    await waitFor(() =>
      expect(items.supersedeFeeItem).toHaveBeenLastCalledWith(
        expect.any(String),
        saved.id,
        expect.objectContaining({ expected_version: 2, name: 'Newer unsaved input' })
      )
    );
    await waitFor(() => expect(screen.queryByLabelText(/^Fee name/)).toBeNull());
  });
});
