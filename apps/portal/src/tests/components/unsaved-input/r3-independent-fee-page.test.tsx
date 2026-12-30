import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import FeeDraftsPage from '@/pages/finance/collection/FeeDraftsPage';
import type { FeePolicyVersion } from '@/pages/finance/collection/collection-types';
import { expectGuardedReplacement } from './in-place-replacement';
import { renderWithLeaveProbe } from './guarded-screen-harness';

const api = vi.hoisted(() => ({ listFeePolicies: vi.fn(), listPublishedVersions: vi.fn() }));
vi.mock('@/pages/finance/collection/collection-api', () => api);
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
  organization_id: 'school-1',
  academic_year_id: 'year-1',
  name: 'Tuition',
  cohort_grade_level_id: null,
  cohort_all_grades: true,
  currency: 'KES',
  due_rule: 'day_of_month',
  due_offset: 10,
  discount_precedence: ['sibling'],
  fee_structure_ids: [],
  lines: [],
  created_by: 'actor',
  updated_by: 'actor',
  published_by: null,
  published_at: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
};
function page() {
  return (
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <FeeDraftsPage />
    </QueryClientProvider>
  );
}
const rename = () => {
  fireEvent.change(screen.getByLabelText(/^Fee name/), { target: { value: 'Unsaved tuition' } });
};
const choose = () =>
  fireEvent.click(screen.getByRole('button', { name: /Tuition Draft revision/ }));
const create = () => fireEvent.click(screen.getByRole('button', { name: 'New fee draft' }));

describe('R3 fee page replacement boundaries', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.listFeePolicies.mockResolvedValue({
      data: [draft],
      meta: { hasMore: false, nextCursor: null },
    });
    api.listPublishedVersions.mockResolvedValue({
      data: [],
      meta: { hasMore: false, nextCursor: null },
    });
  });
  it('R3 starting a new fee must warn before replacing an edited existing fee', async () => {
    await expectGuardedReplacement({
      page: page(),
      prepare: async () => {
        await screen.findByRole('button', { name: /Tuition Draft revision/ });
        choose();
        fireEvent.click(screen.getByRole('button', { name: 'Edit draft' }));
      },
      dirty: rename,
      replace: create,
      retained: () => expect(screen.getByLabelText(/^Fee name/)).toHaveValue('Unsaved tuition'),
      discarded: () => expect(screen.getByLabelText(/^Fee name/)).toHaveValue(''),
    });
  });
  it('R3 selecting a listed fee must warn before removing an unsaved new editor', async () => {
    await expectGuardedReplacement({
      page: page(),
      prepare: async () => {
        await screen.findByRole('button', { name: /Tuition Draft revision/ });
        create();
      },
      dirty: rename,
      replace: choose,
      retained: () => expect(screen.getByLabelText(/^Fee name/)).toHaveValue('Unsaved tuition'),
      discarded: () => expect(screen.queryByLabelText(/^Fee name/)).toBeNull(),
    });
  });
  it('a clean editor can be replaced without a warning', async () => {
    renderWithLeaveProbe(page());
    await screen.findByRole('button', { name: /Tuition Draft revision/ });
    create();
    choose();
    expect(screen.queryByLabelText(/^Fee name/)).toBeNull();
    expect(screen.queryByRole('dialog', { name: 'Leave this page?' })).toBeNull();
  });
});
