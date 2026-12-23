/**
 * Feature 96 FR-019: the school's onboarding batches on the roster screen, so a
 * second administrator or another device can place a batch's learners.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';

const access = vi.hoisted(() => ({ projection: { status: 'loading' } as CapabilityProjection }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => access.projection,
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    hasRole: () => true,
    getCurrentOrganizationId: () => 'org-1',
    profile: { id: 'caller-2', school_id: 'org-1', tenant_id: 't1' },
  }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
const roster = vi.hoisted(() => ({ fetchRosterOptions: vi.fn(), listLearnerBatchItems: vi.fn() }));
vi.mock('@/lib/api/learner-batches', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/learner-batches')>()),
  ...roster,
}));
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));
vi.mock('@/lib/api/academic-versions', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/academic-versions')>()),
  fetchCohorts: () => Promise.resolve({ data: [] }),
}));

import RosterBatchPage from './RosterBatchPage';
import { emittable } from '@/tests/support/capability-stand-in';

const SLOW = { timeout: 5000 };
const row = (id: string, state: string, unplaced: number, name: string) => ({
  batch_id: id,
  created_at: '2026-03-01T08:00:00.000Z',
  created_by_name: name,
  state,
  counts: { total: 3, placed: 3 - unplaced, unplaced },
});
let pages: Record<string, unknown>;

const admit = (ids: string[]) => {
  access.projection = {
    status: 'ready',
    admitted: emittable(ids),
    fetchedAt: Date.now(),
  } as unknown as CapabilityProjection;
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  window.sessionStorage.clear();
  admit(['BP-LEARNER-ONBOARD-BATCH-001', 'BP-ENROLMENT-BATCH-001', 'BP-ENROLMENT-CREATE-001']);
  roster.fetchRosterOptions.mockResolvedValue({
    academic_years: [], class_sections: [], academic_years_truncated: false, class_sections_truncated: false,
  });
  roster.listLearnerBatchItems.mockResolvedValue({ data: [], meta: { limit: 100, hasMore: false, nextAfter: null } });
  pages = {
    first: {
      data: [
        row('b-open', 'completed_with_failures', 2, 'Amina Otieno'),
        row('b-done', 'committed', 0, 'Baraka Mwangi'),
        row('b-draft', 'validated', 3, 'Chege Njoroge'),
      ],
      pagination: 'LIVE_KEYSET',
      meta: { limit: 25, hasMore: true, nextCursor: 'next-1' },
    },
    'next-1': {
      data: [row('b-old', 'committed', 1, 'Dalia Kamau')],
      pagination: 'LIVE_KEYSET',
      meta: { limit: 25, hasMore: false, nextCursor: null },
    },
  };
  http.get.mockImplementation((url: string, config?: { params?: { cursor?: string } }) =>
    Promise.resolve({
      data: url === '/enrollments/batches' ? pages[config?.params?.cursor ?? 'first'] : { policy: null },
    }),
  );
});

function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <RosterBatchPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const rowOf = async (name: string) => (await screen.findByText(name, {}, SLOW)).closest('tr') as HTMLElement;

describe('feature-96 FR-019 batches of the school on the roster screen', () => {
  it('offers Place learners only on a finished batch with unplaced learners', async () => {
    open();
    const openRow = await rowOf('Amina Otieno');
    expect(within(openRow).getByRole('button', { name: 'Place learners' })).toBeInTheDocument();
    expect(openRow).toHaveTextContent('1 of 3 placed');
    for (const name of ['Baraka Mwangi', 'Chege Njoroge']) {
      expect(within(await rowOf(name)).queryByRole('button', { name: 'Place learners' })).toBeNull();
    }
    expect(http.get).toHaveBeenCalledWith('/enrollments/batches', { params: { organization_id: 'org-1' } });
  }, 20000);

  it('loads the next page by cursor and opens the batch it is asked to place', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Show older batches' }, SLOW));
    const old = await rowOf('Dalia Kamau');
    fireEvent.click(within(old).getByRole('button', { name: 'Place learners' }));
    expect(await screen.findByRole('heading', { name: 'Place these learners in a class' }, SLOW)).toBeInTheDocument();
    expect(roster.listLearnerBatchItems).toHaveBeenCalledWith('b-old', 0, 100);
  }, 20000);

  it('lists batches but offers no placing without enrolment authority', async () => {
    admit(['BP-LEARNER-ONBOARD-BATCH-001']);
    open();
    await rowOf('Amina Otieno');
    expect(screen.queryByRole('button', { name: 'Place learners' })).toBeNull();
  }, 20000);
});
