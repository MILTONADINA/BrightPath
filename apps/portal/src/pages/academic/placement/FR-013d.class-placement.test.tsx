/**
 * Feature 96 FR-013.c and FR-013.d: the class placement screen. Only the
 * transport, sign-in context and projection are stood in for.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const who = vi.hoisted(() => ({ admitted: new Set<string>() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'head', tenant_id: 't1' }, getCurrentOrganizationId: () => 'school-1' }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: who.admitted }),
  useIsOperationAdmitted: (id: string) => who.admitted.has(id),
}));
vi.mock('@/components/navigation/capability-projection/capabilityProjectionStore', () => ({
  isProjectionStale: () => false,
}));

import ClassPlacementPage from './ClassPlacementPage';

const PATH = '/enrolment/schools/school-1/cohort-section-links';
const LINK = {
  id: 'link-1',
  cohort_version_id: 'cohort-1',
  cohort_name: 'Grade 7',
  class_section_name: 'East',
  status: 'published',
  drafted_by: 'clerk',
};
const COHORT = { id: 'cohort-1', name: 'Grade 7', level_code: 'G7', version_no: 1, status: 'published' };
const page = (data: unknown[]) => ({ data: { data, meta: { limit: 50, hasMore: false, nextCursor: null } } });

function answer(path: string) {
  if (path === PATH) return Promise.resolve(page([LINK]));
  if (path === `${PATH}/section-options`) return Promise.resolve(page([]));
  if (path === '/academic/cohorts') return Promise.resolve(page([COHORT]));
  if (path === '/enrolment-prerequisite-policies/published') return Promise.resolve({ data: { policy: null } });
  if (path === '/enrolment-memberships') return Promise.resolve({ data: { data: [], meta: { nextCursor: null } } });
  if (path === '/enrolment/learners') return Promise.resolve({ data: { data: [], total: 0 } });
  return Promise.reject(new Error(`unexpected read ${path}`));
}

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ClassPlacementPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('FR-013.d class placement screen', () => {
  beforeEach(() => {
    api.get.mockReset().mockImplementation(answer);
    api.post.mockReset().mockResolvedValue({ data: {} });
    who.admitted = new Set(['BP-ENROLMENT-CREATE-001', 'BP-ACADEMIC-COHORT-001']);
  });

  it('FR-013.d offers the link panel and the enrolment form, and names the class of the chosen cohort', async () => {
    show();
    expect(await screen.findByText('Grade 7 to East')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Enrol a learner' })).toBeInTheDocument();
    const cohortField = screen
      .getAllByRole('combobox')
      .find((box) => box.querySelector('option[value="cohort-1"]'));
    fireEvent.change(cohortField as HTMLElement, { target: { value: 'cohort-1' } });
    expect(await screen.findByText('Class: East')).toBeInTheDocument();
    const paths = api.get.mock.calls.map(([path]) => path);
    expect(paths).toContain('/enrolment/learners');
    expect(paths).not.toContain('/students');
  });

  it('FR-013.c shows who ended a link, when and why', async () => {
    api.get.mockImplementation((path: string) =>
      path === PATH
        ? Promise.resolve(
            page([
              {
                ...LINK,
                status: 'superseded',
                ended_at: '2026-03-04T09:00:00Z',
                ended_by_name: 'Head Teacher',
                end_reason: 'Wrong section',
              },
            ]),
          )
        : answer(path),
    );
    show();
    expect(await screen.findByText('Ended 2026-03-04 by Head Teacher: Wrong section')).toBeInTheDocument();
  });

  it('FR-013.c ends a published link with its reason and intent', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'End Grade 7 to East' }));
    fireEvent.change(screen.getByLabelText(/Reason for ending/), { target: { value: 'Wrong section' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm end' }));
    expect(await screen.findByText(/^Ended Grade 7 to East/)).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith(
      `${PATH}/link-1/end`,
      { reason: 'Wrong section', intent_id: expect.any(String) },
      { headers: { 'Idempotency-Key': expect.any(String) } },
    );
  });
});
