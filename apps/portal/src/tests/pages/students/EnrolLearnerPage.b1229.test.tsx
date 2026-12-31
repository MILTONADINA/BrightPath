/**
 * b1229 / J002: /students/enrol, the single-learner enrolment screen
 * (BP-ENROLMENT-CREATE-001; features/feature-31 "Enrol learner screen").
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import { ADMIN_ROLES } from '@/hooks/useCapabilities/roles-admin';
import { sharedRoutes } from '@/routes/shared.routes';
import { emittable } from '@/tests/support/capability-stand-in';

const { http, admitted } = vi.hoisted(() => ({
  http: { get: vi.fn(), post: vi.fn() },
  admitted: { ids: [] as string[] },
}));

vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: (): CapabilityProjection => ({
    status: 'ready',
    admitted: emittable(admitted.ids),
    fetchedAtMs: Date.now(),
  } as CapabilityProjection),
}));
vi.mock('@/pages/admin/role-grants/grants-api', () => ({ fetchGrants: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1', profile: { id: 'caller-1', tenant_id: 't1' } }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import EnrolLearnerPage from '@/pages/students/enrol/EnrolLearnerPage';

const LEARNER = { id: 'learner-1', first_name: 'Amani', last_name: 'Otieno', admission_number: 'ADM-7' };
const COHORT = {
  id: 'cohort-v1', cohort_key: 'k1', version_no: 1, calendar_version_id: 'cal-1', name: 'Grade 4 East',
  level_code: 'G4', capacity: 30, status: 'published', published_at: '2026-01-01T00:00:00Z',
};

const POLICY = { id: 'policy-1', version_no: 1, status: 'published', prerequisite_kinds: ['ACCEPTED_OFFER'] };

function reads(learners: unknown[] = [LEARNER], policy: typeof POLICY | null = POLICY) {
  http.get.mockImplementation((path: string) => {
    if (path === '/students/picker') {
      return Promise.resolve({ data: { items: learners, next_cursor: null } });
    }
    if (path === '/enrolment-prerequisite-policies/published') {
      return Promise.resolve({ data: { policy } });
    }
    return Promise.resolve({ data: { data: [COHORT], meta: { limit: 100, hasMore: false, nextCursor: null } } });
  });
}

const refusal = (status: number, code: string) => Object.assign(new Error('refused'), { response: { status, data: { code } } });

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <EnrolLearnerPage />
    </QueryClientProvider>,
  );
}

async function fill() {
  await screen.findByRole('option', { name: /Otieno, Amani/ });
  await screen.findByRole('option', { name: /Grade 4 East.*G4/ });
  fireEvent.change(screen.getByRole('combobox', { name: /^learner/i }), { target: { value: LEARNER.id } });
  fireEvent.change(screen.getByRole('combobox', { name: /class/i }), { target: { value: COHORT.id } });
  await screen.findByRole('option', { name: 'ACCEPTED_OFFER' });
  fireEvent.change(screen.getByRole('combobox', { name: /prerequisite kind/i }), { target: { value: 'ACCEPTED_OFFER' } });
  fireEvent.change(screen.getByLabelText(/effective from/i), { target: { value: '2026-01-19' } });
}

const save = () => fireEvent.click(screen.getByRole('button', { name: /^enrol learner$/i }));
const posts = (path: string) => http.post.mock.calls.filter((c) => c[0] === path).map((c) => c[1] as Record<string, string>);

const authorized = { data: { id: 'record-9', consumed: false } };
const membership = { data: { id: 'm-1', status: 'active', effective_from: '2026-01-19' } };

describe('b1229 enrol learner screen', () => {
  beforeEach(() => {
    http.get.mockReset();
    http.post.mockReset();
    admitted.ids = ['BP-ENROLMENT-CREATE-001'];
    reads();
  });

  it('B1229-ENR-AC1: the route, binding, role list and menu entry open the screen on its capability only', () => {
    const students = sharedRoutes.find((r) => r.path === '/students');
    expect(students?.children?.map((c) => c.path)).toContain('enrol');
    expect(NAV_OPERATION_BINDINGS['/students/enrol']).toBe('BP-ENROLMENT-CREATE-001');
    expect(ADMIN_ROLES.school_administrator.routes).toContain('/students/enrol');
    const offered: string[] = [];
    const projection = { status: 'ready', admitted: emittable(['BP-ENROLMENT-CREATE-001']), fetchedAtMs: Date.now() } as CapabilityProjection;
    addBoundScreenNavItems((item) => offered.push(item.label), (href) => routeAdmittedByGrant(href, projection));
    expect(offered).toEqual(['Enrol Learner']);
  });

  it('B1229-ENR-AC1: without the capability the page is refused and reads nothing', () => {
    admitted.ids = [];
    mount();
    expect(screen.getByRole('alert')).toHaveTextContent(/do not have access/i);
    expect(http.get).not.toHaveBeenCalled();
  });

  it('B1229-ENR-AC2/AC4: chooses learner and class from reads, then authorizes and creates with the returned record id', async () => {
    http.post.mockResolvedValueOnce(authorized).mockResolvedValueOnce(membership);
    mount();
    await fill();
    save();
    expect(await screen.findByText(/learner enrolled/i)).toBeInTheDocument();
    expect(posts('/enrolment-prerequisites')[0]).toMatchObject({
      organization_id: 'school-1', learner_id: LEARNER.id, prerequisite_kind: 'ACCEPTED_OFFER',
    });
    expect(posts('/enrolment-memberships')[0]).toMatchObject({
      organization_id: 'school-1', learner_id: LEARNER.id, cohort_version_id: COHORT.id,
      effective_from: '2026-01-19', prerequisite_record_id: 'record-9',
    });
    expect(Object.keys(posts('/enrolment-memberships')[0]).sort()).toEqual(
      ['cohort_version_id', 'effective_from', 'intent_id', 'learner_id', 'organization_id', 'prerequisite_record_id'],
    );
  });

  it('B1229-ENR-AC3: a failed learner read says so with a retry, never an empty list', async () => {
    http.get.mockRejectedValue(refusal(500, 'X'));
    mount();
    expect((await screen.findAllByText('Could not load. Try again.')).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: /retry/i }).length).toBeGreaterThan(0);
    expect(screen.queryByText(/no learners/i)).not.toBeInTheDocument();
  });

  it('B1229-ENR-AC3: a release refusal reads as not available', async () => {
    http.get.mockRejectedValue(refusal(503, 'RELEASE_AUTHORITY_UNAVAILABLE'));
    mount();
    expect((await screen.findAllByText("This is not available in your school's release.")).length).toBeGreaterThan(0);
  });

  it('B1229-ENR-AC5: a refused create announces the reason and keeps the prerequisite intent', async () => {
    http.post
      .mockResolvedValueOnce(authorized)
      .mockRejectedValueOnce(refusal(409, 'ENROLMENT_COHORT_FULL'))
      .mockResolvedValueOnce(authorized)
      .mockResolvedValueOnce(membership);
    mount();
    await fill();
    save();
    expect(await screen.findByText(/no remaining seat/i)).toBeInTheDocument();
    expect(screen.queryByText(/learner enrolled/i)).not.toBeInTheDocument();
    save();
    expect(await screen.findByText(/learner enrolled/i)).toBeInTheDocument();
    const [first, second] = posts('/enrolment-prerequisites');
    expect(second.intent_id).toBe(first.intent_id);
  });

  it('B1229-ENR-AC5: a lost answer is not confirmed and the retry reuses both intents', async () => {
    http.post
      .mockResolvedValueOnce(authorized)
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(authorized)
      .mockResolvedValueOnce(membership);
    mount();
    await fill();
    save();
    expect(await screen.findByText(/not confirmed/i)).toBeInTheDocument();
    save();
    await waitFor(() => expect(posts('/enrolment-memberships')).toHaveLength(2));
    const [a, b] = posts('/enrolment-memberships');
    expect(b.intent_id).toBe(a.intent_id);
    expect(posts('/enrolment-prerequisites')[1].intent_id).toBe(posts('/enrolment-prerequisites')[0].intent_id);
  });

  it('B1229-ENR-AC7: the kind is chosen from the published policy, never typed', async () => {
    mount();
    expect(await screen.findByRole('option', { name: 'ACCEPTED_OFFER' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /prerequisite kind code/i })).not.toBeInTheDocument();
  });

  it('B1229-ENR-AC7: with no published policy it says so and cannot save', async () => {
    reads([LEARNER], null);
    mount();
    expect(await screen.findByText(/no published prerequisite policy/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^enrol learner$/i })).toBeDisabled();
  });

  it('B1229-ENR-AC7: a failed policy read is shown as failed, never as no policy', async () => {
    reads();
    const answer = http.get.getMockImplementation() as (path: string) => Promise<unknown>;
    http.get.mockImplementation((path: string) =>
      path === '/enrolment-prerequisite-policies/published' ? Promise.reject(refusal(500, 'X')) : answer(path),
    );
    mount();
    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    expect(screen.queryByText(/no published prerequisite policy/i)).not.toBeInTheDocument();
  });

  it('B1229-ENR-AC7: publishing from the panel on this screen offers the new kinds at once', async () => {
    reads([LEARNER], null);
    http.post.mockResolvedValueOnce({ data: { ...POLICY, status: 'draft' } }).mockResolvedValueOnce({ data: POLICY });
    mount();
    await screen.findByText(/no published prerequisite policy/i);
    fireEvent.change(screen.getByRole('textbox', { name: /prerequisite kinds/i }), { target: { value: 'ACCEPTED_OFFER' } });
    fireEvent.click(screen.getByRole('button', { name: /save draft/i }));
    await screen.findByText(/draft saved/i);
    fireEvent.click(screen.getByRole('button', { name: /publish draft/i }));
    expect(await screen.findByRole('option', { name: 'ACCEPTED_OFFER' })).toBeInTheDocument();
  });

  it('B1229-ENR-AC6: the existing policy panel is on the screen', () => {
    mount();
    expect(screen.getByRole('heading', { name: /enrolment prerequisites/i })).toBeInTheDocument();
  });
});
