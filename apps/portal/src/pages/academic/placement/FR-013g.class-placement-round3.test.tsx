/**
 * Feature 96 FR-013.g on the portal: only the newest draft offers publication,
 * the placement form pages its cohorts, one content keeps one intent id until it
 * is saved, and the screen's route is offered by the projected capability only.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const who = vi.hoisted(() => ({ admitted: new Set<string>() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'head', tenant_id: 't1' },
    getCurrentOrganizationId: () => 'school-1',
  }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: who.admitted }),
  useIsOperationAdmitted: (id: string) => who.admitted.has(id),
}));
vi.mock('@/components/navigation/capability-projection/capabilityProjectionStore', () => ({
  isProjectionStale: () => false,
}));

import { ADMIN_ROLES } from '@/hooks/useCapabilities/roles-admin';
import { enrolmentRefusal } from '../enrolment/enrolment-acts.strings';
import { useEnrolmentWrite } from '../enrolment/useEnrolmentWrite';
import ClassPlacementPage from './ClassPlacementPage';

const PATH = '/enrolment/schools/school-1/cohort-section-links';
const draft = (id: string, name: string, publishable: boolean) => ({
  id,
  cohort_version_id: 'cohort-1',
  cohort_name: name,
  class_section_name: 'East',
  status: 'draft',
  drafted_by: 'clerk',
  publishable,
});
const cohort = (id: string, name: string) => ({
  id,
  name,
  level_code: 'G7',
  version_no: 1,
  status: 'published',
});
const page = (data: unknown[], nextCursor: string | null = null) => ({
  data: { data, meta: { limit: 50, hasMore: nextCursor !== null, nextCursor } },
});

function answer(path: string, config?: { params?: { cursor?: string } }) {
  if (path === PATH)
    return Promise.resolve(page([draft('old', 'Grade 6', false), draft('new', 'Grade 7', true)]));
  if (path === '/academic/cohorts')
    return Promise.resolve(
      config?.params?.cursor
        ? page([cohort('cohort-51', 'Grade 9')])
        : page([cohort('cohort-1', 'Grade 7')], 'next')
    );
  if (path === '/enrolment-prerequisite-policies/published')
    return Promise.resolve({ data: { policy: null } });
  if (path === '/enrolment-memberships')
    return Promise.resolve({ data: { data: [], meta: { nextCursor: null } } });
  if (path === '/enrolment/learners') return Promise.resolve({ data: { data: [], total: 0 } });
  return Promise.reject(new Error(`unexpected read ${path}`));
}

const show = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <ClassPlacementPage />
      </MemoryRouter>
    </QueryClientProvider>
  );

describe('FR-013.g class placement, round 3', () => {
  beforeEach(() => {
    api.get.mockReset().mockImplementation(answer);
    api.post.mockReset();
    who.admitted = new Set(['BP-ENROLMENT-CREATE-001', 'BP-ACADEMIC-COHORT-001']);
  });

  it('offers publication for the newest draft only', async () => {
    show();
    expect(
      await screen.findByRole('button', { name: 'Publish Grade 7 to East' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Publish Grade 6 to East' })
    ).not.toBeInTheDocument();
  });

  it('reaches a cohort past the first page in the enrolment form', async () => {
    show();
    const more = await screen.findByRole('button', { name: 'Show more: Class or cohort' });
    await waitFor(() => expect(more).toBeEnabled());
    fireEvent.click(more);
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Class or cohort/ }));
    expect(await screen.findByRole('option', { name: /Grade 9/ })).toBeInTheDocument();
  });

  it('keeps one intent for one content through a refusal, a lost answer and an undone edit', async () => {
    const stepUp = { response: { status: 403, data: { code: 'SECURITY.STEP_UP.REQUIRED' } } };
    const { result } = renderHook(() => useEnrolmentWrite<unknown>());
    const send = (school: string) =>
      act(() => result.current.send('/writes', { organization_id: school }, true));
    const intents = () =>
      api.post.mock.calls.map(([, body]) => (body as { intent_id: string }).intent_id);

    api.post.mockRejectedValueOnce(stepUp).mockRejectedValueOnce({}).mockRejectedValueOnce(stepUp);
    await send('school-1');
    await send('school-1');
    await send('school-2');
    api.post.mockResolvedValue({ data: {} });
    await send('school-1');
    const [first, second, other, fourth] = intents();
    expect(second).toBe(first);
    expect(other).not.toBe(first);
    expect(fourth).toBe(first);
    // A saved request releases its intent: the next one is a new act.
    await send('school-1');
    expect(intents()[4]).not.toBe(first);
  });

  it('says a newer link exists', () => {
    expect(
      enrolmentRefusal({
        response: { status: 409, data: { code: 'ENROLMENT_SECTION_LINK_SUPERSEDED' } },
      })
    ).toBe('A newer link of this class exists. Review that one.');
  });

  it('offers the screen by the projected capability, never by a role label', () => {
    for (const role of Object.values(ADMIN_ROLES)) {
      expect(role.routes).not.toContain('/academic/class-placement');
    }
  });
});
