/**
 * Feature 31 FR-048/FR-040: one school behind the transport, for the enrolment
 * screen suites. Capability ids come from the backend role catalogue, so the
 * stand-in cannot admit an id the server does not know. Responses are in the
 * shape the shared client hands on (the `{ success, data }` envelope removed).
 */

// Read through Vite: the portal TypeScript project does not list backend files.
type Catalogue = { ROLE_CAPABILITIES: { school_administrator: readonly string[] } };
const [catalogue] = Object.values(
  import.meta.glob<Catalogue>(
    '../../../../../backend/src/auth/role-grants/first-school-role.catalogue.ts',
    {
      eager: true,
    }
  )
);

export const ENROLMENT_CAPABILITY = 'BP-ENROLMENT-CREATE-001';

/** Everything a school administrator's grant holds, approval marks excluded. */
export const ADMINISTRATOR_IDS: readonly string[] =
  catalogue.ROLE_CAPABILITIES.school_administrator.filter((id) => !id.endsWith(':APPROVE'));

export const readyProjection = (ids: readonly string[]) => ({
  status: 'ready' as const,
  admitted: new Set(ids),
  fetchedAtMs: Date.now(),
});

export const SCHOOL = '22222222-2222-4222-8222-222222222222';

export const COHORT = {
  id: '7c000000-0000-4000-8000-000000000001',
  cohort_key: '7c000000-0000-4000-8000-0000000000aa',
  version_no: 1,
  calendar_version_id: '7a000000-0000-4000-8000-000000000001',
  name: 'Grade 7 East',
  level_code: 'G7',
  capacity: 30,
  status: 'published' as const,
  published_at: '2026-01-05T09:00:00.000Z',
};

export const LEARNER = {
  id: '5a000000-0000-4000-8000-000000000001',
  first_name: 'Amina',
  last_name: 'Otieno',
  admission_number: 'ADM-014',
};

export const POLICY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const RECORD_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

export const MEMBER = {
  id: '6d000000-0000-4000-8000-000000000001',
  learner_id: LEARNER.id,
  cohort_version_id: COHORT.id,
  first_name: LEARNER.first_name,
  last_name: LEARNER.last_name,
  admission_number: LEARNER.admission_number,
  effective_from: '2026-01-05',
  ended_on: null as string | null,
};

export const membersAnswer = (rows: (typeof MEMBER)[], nextCursor: string | null = null) =>
  Promise.resolve({
    data: {
      pagination: 'LIVE_KEYSET',
      data: rows,
      meta: { limit: 50, hasMore: nextCursor !== null, nextCursor },
    },
  });

export function schoolGet(path: string): Promise<unknown> {
  if (path === '/enrolment-prerequisite-policies/published')
    return Promise.resolve({ data: { policy: null } });
  if (path === '/enrolment-memberships') return membersAnswer([]);
  // The calendar choices of the publish form on the same screen.
  if (path === '/academic/calendar-years') {
    return Promise.resolve({ data: { data: [], meta: { limit: 25, hasMore: false, nextCursor: null } } });
  }
  if (path === '/academic/cohorts') {
    return Promise.resolve({
      data: { data: [COHORT], meta: { limit: 50, hasMore: false, nextCursor: null } },
    });
  }
  if (path === '/access/role-grants') {
    return Promise.resolve({
      data: {
        data: [{ school_id: SCHOOL, state: 'ACTIVE' }],
        meta: { page: 1, limit: 100, total: 1 },
      },
    });
  }
  if (path === '/academic/calendar-years') {
    return Promise.resolve({
      data: { data: [], meta: { limit: 25, hasMore: false, nextCursor: null } },
    });
  }
  if (path === '/students/picker') {
    return Promise.resolve({ data: { items: [LEARNER], next_cursor: null } });
  }
  return Promise.reject(new Error(`unexpected GET ${path}`));
}

export const POSTS = {
  draft: '/enrolment-prerequisite-policies',
  publish: `/enrolment-prerequisite-policies/${POLICY_ID}/publish`,
  authorize: '/enrolment-prerequisites',
  enrol: '/enrolment-memberships',
} as const;

export function schoolPost(path: string): Promise<unknown> {
  const policy = { id: POLICY_ID, version_no: 1, prerequisite_kinds: ['ACCEPTED_OFFER'] };
  if (path === POSTS.draft) return Promise.resolve({ data: { ...policy, status: 'draft' } });
  if (path === POSTS.publish) return Promise.resolve({ data: { ...policy, status: 'published' } });
  if (path === POSTS.authorize)
    return Promise.resolve({ data: { id: RECORD_ID, consumed: false } });
  if (path === POSTS.enrol)
    return Promise.resolve({ data: { id: 'membership-1', status: 'active' } });
  return Promise.reject(new Error(`unexpected POST ${path}`));
}
