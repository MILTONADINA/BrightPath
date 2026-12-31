/**
 * Feature 31 FR-048: the routed journey on the Classes and Cohorts screen. The
 * real route, route guard and screen run; only the transport, the sign-in
 * context and the projection answer are stood in for.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import {
  ADMINISTRATOR_IDS,
  COHORT,
  ENROLMENT_CAPABILITY,
  LEARNER,
  MEMBER,
  POSTS,
  RECORD_ID,
  SCHOOL,
  membersAnswer,
  readyProjection,
  schoolGet,
  schoolPost,
} from '@/tests/support/enrolment-school-stand-in';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const who = vi.hoisted(() => ({ projection: { status: 'loading' } as unknown, roles: [] as { role: string }[] }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    isLoading: false,
    profile: { id: 'u1', tenant_id: 't1' },
    roles: who.roles,
    hasRole: (role: string) => who.roles.some((held) => held.role === role),
    // No profile school: the context answers the one grant school of the session.
    getCurrentOrganizationId: () => SCHOOL,
  }),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => false }) }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => who.projection,
  // The route guard asks by operation; it answers from the same projection.
  useIsOperationAdmitted: (operation: string | null) => {
    const projection = who.projection as { status: string; admitted?: ReadonlySet<string> };
    return !!operation && projection.status === 'ready' && !!projection.admitted?.has(operation);
  },
}));
vi.mock('@/components/layout/RoleBasedLayout', async () => {
  const { Outlet } = await import('react-router-dom');
  return { RoleBasedLayout: () => <Outlet /> };
});

import { academicVersionRoutes, ACADEMIC_VERSION_PATHS } from '@/routes/academic-versions.routes';

const getPaths = () => api.get.mock.calls.map((call) => call[0]);

function openCohortScreen() {
  const router = createMemoryRouter(academicVersionRoutes, { initialEntries: [ACADEMIC_VERSION_PATHS.cohorts] });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

async function publishPolicy() {
  fireEvent.change(await screen.findByLabelText('Prerequisite kinds'), { target: { value: 'ACCEPTED_OFFER' } });
  click('Save draft');
  await screen.findByText(/Draft saved/);
  click('Publish draft');
  await screen.findByText(/Version 1 is published/);
}

describe('BP-ENROLMENT-CREATE-001 FR-048 enrolment on the Classes and Cohorts screen', () => {
  beforeEach(() => {
    api.get.mockReset().mockImplementation(schoolGet);
    api.post.mockReset().mockImplementation(schoolPost);
    who.roles = [];
    who.projection = readyProjection(ADMINISTRATOR_IDS);
  });

  it('BP-ENROLMENT-CREATE-001 FR-048: a grant-only administrator publishes the policy, picks a learner, authorizes and enrols', async () => {
    openCohortScreen();
    await publishPolicy();

    await screen.findByRole('option', { name: 'Otieno, Amina (ADM-014)' });
    fireEvent.change(screen.getByLabelText('Learner'), { target: { value: LEARNER.id } });
    expect(screen.getByLabelText('Prerequisite kind')).toHaveValue('ACCEPTED_OFFER');
    click('Authorize prerequisite');
    expect(await screen.findByText('Prerequisite authorized for Amina Otieno.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Class or cohort'), { target: { value: COHORT.id } });
    const effectiveFrom = screen.getByLabelText('Effective from').getAttribute('value');
    expect(effectiveFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    click('Enrol learner');
    expect(
      await screen.findByText(`Enrolled Amina Otieno in Grade 7 East from ${effectiveFrom}.`),
    ).toBeInTheDocument();

    const sent = api.post.mock.calls.map(([path, body]) => [path, body]);
    const intent_id = expect.stringMatching(/^[0-9a-f-]{36}$/);
    expect(sent).toEqual([
      [POSTS.draft, { organization_id: SCHOOL, prerequisite_kinds: ['ACCEPTED_OFFER'], intent_id }],
      [POSTS.publish, { organization_id: SCHOOL, intent_id }],
      [POSTS.authorize, { organization_id: SCHOOL, learner_id: LEARNER.id, prerequisite_kind: 'ACCEPTED_OFFER', intent_id }],
      [
        POSTS.enrol,
        {
          organization_id: SCHOOL,
          learner_id: LEARNER.id,
          cohort_version_id: COHORT.id,
          effective_from: effectiveFrom,
          prerequisite_record_id: RECORD_ID,
          intent_id,
        },
      ],
    ]);
    expect(getPaths()).not.toContain('/access/role-grants');
    expect(getPaths()).not.toContain('/students');
    expect(api.get).toHaveBeenCalledWith('/enrolment/learners', { params: expect.objectContaining({ cursor: undefined, limit: 50 }) });
  });

  it('BP-ENROLMENT-CREATE-001 FR-048: without the capability there is no act and none of its reads, whatever the role label', async () => {
    who.roles = [{ role: 'admin' }];
    who.projection = readyProjection(ADMINISTRATOR_IDS.filter((id) => id !== ENROLMENT_CAPABILITY));
    openCohortScreen();

    expect(await screen.findByRole('table', { name: 'Published cohorts' })).toHaveTextContent('Grade 7 East');
    expect(screen.queryByRole('heading', { name: 'Enrol a learner' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Enrolment prerequisites' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Enrol learner' })).not.toBeInTheDocument();
    expect(getPaths()).not.toContain('/students');
    expect(getPaths()).not.toContain('/enrolment/learners');
    expect(getPaths()).not.toContain('/access/role-grants');
    expect(getPaths()).not.toContain('/enrolment-prerequisite-policies/published');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('BP-ENROLMENT-CREATE-001 FR-048: a failed learner read is shown as failed, never as no learners, and can be retried', async () => {
    let answers = false;
    api.get.mockImplementation((path: string) =>
      path === '/enrolment/learners' && !answers ? Promise.reject(new Error('Network Error')) : schoolGet(path),
    );
    openCohortScreen();

    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    expect(screen.queryByText('No learners match.')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Learner')).not.toBeInTheDocument();
    answers = true;
    click('Retry');
    expect(await screen.findByRole('option', { name: 'Otieno, Amina (ADM-014)' })).toBeInTheDocument();
  });

  it('BP-ENROLMENT-CREATE-001 FR-048: a return visit offers the published kinds and authorizes without publishing again', async () => {
    api.get.mockImplementation((path: string) =>
      path === '/enrolment-prerequisite-policies/published'
        ? Promise.resolve({
            data: { policy: { id: 'p', version_no: 3, status: 'published', prerequisite_kinds: ['EXISTING_LEARNER'] } },
          })
        : schoolGet(path),
    );
    openCohortScreen();

    expect(await screen.findByLabelText('Prerequisite kind')).toHaveValue('EXISTING_LEARNER');
    expect(screen.getByText(/Version 3 is published/)).toBeInTheDocument();
    await screen.findByRole('option', { name: 'Otieno, Amina (ADM-014)' });
    fireEvent.change(screen.getByLabelText('Learner'), { target: { value: LEARNER.id } });
    click('Authorize prerequisite');
    expect(await screen.findByText('Prerequisite authorized for Amina Otieno.')).toBeInTheDocument();
    expect(api.post.mock.calls.map((call) => call[0])).toEqual([POSTS.authorize]);
  });

  async function chooseCohort() {
    await screen.findByRole('option', { name: 'Grade 7 East (G7)' });
    fireEvent.change(screen.getByLabelText('Class or cohort'), { target: { value: COHORT.id } });
  }
  const withMembers = (answer: () => Promise<unknown>) =>
    api.get.mockImplementation((path: string) => (path === '/enrolment-memberships' ? answer() : schoolGet(path)));

  it('BP-ENROLMENT-CREATE-001 FR-043: the chosen cohort lists its members, page by page, each linking to withdrawal', async () => {
    const second = { ...MEMBER, id: '6d000000-0000-4000-8000-000000000002', last_name: 'Baraka', ended_on: '2026-03-02' };
    api.get.mockImplementation((path: string, config?: { params?: { cursor?: string } }) => {
      if (path !== '/enrolment-memberships') return schoolGet(path);
      return config?.params?.cursor === MEMBER.id ? membersAnswer([second]) : membersAnswer([MEMBER], MEMBER.id);
    });
    openCohortScreen();
    await chooseCohort();

    expect(await screen.findByRole('link', { name: 'Withdraw Amina Otieno' })).toHaveAttribute(
      'href',
      `/academic/enrollments/${MEMBER.id}/withdraw`,
    );
    expect(api.get).toHaveBeenCalledWith('/enrolment-memberships', {
      params: { cohort_version_id: COHORT.id, limit: 50 },
    });
    click('Show more learners');
    expect(await screen.findByRole('link', { name: 'See the withdrawal of Amina Baraka' })).toBeInTheDocument();
    expect(screen.getByText(/Ended 2026-03-02/)).toBeInTheDocument();
  });

  it('BP-ENROLMENT-CREATE-001 FR-043: without the withdrawal capability the members are listed with no link', async () => {
    who.projection = readyProjection(ADMINISTRATOR_IDS.filter((id) => id !== 'BP-PROGRESSION-WITHDRAW-001'));
    withMembers(() => membersAnswer([MEMBER]));
    openCohortScreen();
    await chooseCohort();

    expect(await screen.findByText(/Otieno, Amina \(ADM-014\), from 2026-01-05/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Withdraw/ })).not.toBeInTheDocument();
  });

  it('BP-ENROLMENT-CREATE-001 FR-043: a failed member read is shown as failed, never as an empty cohort', async () => {
    let answers = false;
    withMembers(() => (answers ? membersAnswer([]) : Promise.reject(new Error('Network Error'))));
    openCohortScreen();
    await chooseCohort();

    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    expect(screen.queryByText('No learner is enrolled here yet.')).not.toBeInTheDocument();
    answers = true;
    click('Retry');
    expect(await screen.findByText('No learner is enrolled here yet.')).toBeInTheDocument();
  });
});
