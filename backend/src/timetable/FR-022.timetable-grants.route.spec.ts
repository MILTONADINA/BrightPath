/**
 * Feature 89 FR-022.3: the versioned-timetable routes and the slot pickers
 * through the real guard chain. Only SupabaseGuard is replaced, to say who is
 * signed in; admission comes from stored grants alone (no user_roles row).
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  refusals,
  SCHOOL,
  SIBLING,
  PERSON,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { TimetableModule } from './timetable.module';

const id = (n: number) =>
  `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const SECTION = id(11);
const SECTION_SIBLING = id(13);
const OFFERING = id(1);
const UNMAPPED = id(2);
const VERSION = id(31);
const SESSION = { sessionId: id(77) };

const offering = (rowId: string): Row => ({
  id: rowId,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  is_active: true,
  semester: 1,
  courses: { course_code: 'BIT101', course_name: 'Networks' },
  academic_years: { name: '2026/2027' },
});

function world(): GrantWorld {
  const w = grantWorld({
    profiles: [
      {
        id: PERSON,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'active',
        archived_at: null,
      },
    ],
    class_sections: [
      {
        id: SECTION,
        tenant_id: TENANT,
        is_active: true,
        name: 'Year 1 A',
        classes: { organization_id: SCHOOL },
        programs: null,
      },
    ],
    course_offerings: [offering(OFFERING), offering(UNMAPPED)],
    // The row the stand-in publication function names.
    timetable_versions: [
      {
        id: id(79),
        tenant_id: TENANT,
        organization_id: SCHOOL,
        period_id: id(40),
        state: 'published',
        published_at: new Date(),
        policy_versions: {},
        created_at: new Date(),
        updated_at: new Date(),
      },
    ],
    tertiary_offering_section_mappings: [
      {
        id: id(21),
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: OFFERING,
        class_section_id: SECTION,
        ended_at: null,
        confirmed_at: new Date(),
      },
    ],
  });
  // The provider session holds a live second factor.
  w.db.$queryRaw = (first: unknown) => {
    const text = JSON.stringify(first);
    return Promise.resolve(
      text.includes('mfa_factors')
        ? [
            {
              factor_id: id(78),
              elevated_at: new Date(),
              principal_epoch: 0,
              has_verified_factor: true,
            },
          ]
        : // A stand-in for the database function a publication or withdrawal calls.
          [{ id: id(79) }],
    );
  };
  return w;
}

type Method = 'get' | 'post';
const INTENT = id(90);
/** [capability, method, url, body]. */
const TABLE: [string, Method, string, Row?][] = [
  ['timetable.draft', 'get', `/timetables/versions?period_id=${id(40)}`],
  [
    'timetable.publish',
    'post',
    `/timetables/drafts/${VERSION}/publish`,
    { intent_id: INTENT, base_version: 1 },
  ],
  ['timetable.view', 'get', '/timetables/current'],
  [
    'timetable.withdraw',
    'post',
    `/timetables/versions/${VERSION}/withdraw`,
    {
      intent_id: INTENT,
      base_version: 0,
      effective_at: '2027-01-10T09:00:00Z',
      reason: 'room closed',
    },
  ],
  [
    'timetable.exception.record',
    'post',
    `/timetables/versions/${VERSION}/exceptions`,
    {
      intent_id: INTENT,
      slot_no_a: 1,
      slot_no_b: 2,
      cohort_id: SECTION,
      reason: 'accommodation',
      offering_version_ids: [OFFERING],
      accommodation_version: 1,
      expires_at: '2027-01-31T00:00:00Z',
    },
  ],
  ['timetable.policy.configure', 'get', '/timetables/policies/current'],
  [
    'timetable.utilization.read',
    'get',
    `/timetables/utilization?period_id=${id(40)}`,
  ],
  ['timetable.draft', 'get', '/timetables/options/classes'],
  ['timetable.draft', 'get', '/timetables/options/subjects'],
  ['timetable.draft', 'get', '/timetables/options/teachers'],
  [
    'timetable.draft',
    'get',
    `/timetables/options/offerings?class_section_id=${SECTION}`,
  ],
];

/** Every row has four cells: jest hands `done` to a missing one. */
const ROUTES = TABLE.map(
  ([capability, method, url, body]): [
    string,
    Method,
    string,
    Row | undefined,
  ] => [capability, method, url, body],
);

describe('FR-022-AC2 versioned-timetable routes admit stored grants only', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  const call = async (
    w: GrantWorld,
    method: Method,
    url: string,
    body?: Row,
    user: Row = SESSION,
  ) => {
    app = await moduleOver(w, [TimetableModule], user);
    const sent = request(app.getHttpServer())[method](url);
    const res = await (body ? sent.send(body) : sent);
    await app.close();
    app = undefined;
    return res;
  };

  describe.each(ROUTES)('%s %s %s', (capability, method, url, body) => {
    it('admits a stored grant holder', async () => {
      const w = world();
      w.named(capability);
      const res = await call(w, method, url, body);
      expect([401, 403]).not.toContain(res.status);
      expect(res.status).toBeLessThan(500);
    });

    it.each(refusals(capability).filter(([name]) => !name.includes('sibling')))(
      'refuses %s',
      async (_case, arrange) => {
        const w = world();
        arrange(w);
        const res = await call(w, method, url, body);
        expect([403, 404]).toContain(res.status);
      },
    );

    it('refuses a grant of another capability', async () => {
      const w = world();
      w.named(
        capability === 'timetable.view' ? 'timetable.draft' : 'timetable.view',
      );
      const res = await call(w, method, url, body);
      expect(res.status).toBe(403);
    });

    it('refuses a support session even when the person holds it', async () => {
      const w = world();
      w.named(capability);
      const res = await call(w, method, url, body, {
        ...SESSION,
        actorSub: id(99),
      });
      expect(res.status).toBe(403);
    });
  });

  // A holder at a sibling school never reaches this school: the version
  // routes refuse the profile school, the pickers answer nothing of it.
  it.each(ROUTES.filter(([, , url]) => !url.includes('/options/')))(
    'refuses a %s grant of a sibling school: %s %s',
    async (capability, method, url, body) => {
      const w = world();
      w.named(capability, { organization_id: SIBLING });
      const res = await call(w, method, url, body);
      expect([403, 404]).toContain(res.status);
    },
  );

  it('a sibling-school drafter is offered nothing of this school', async () => {
    const w = world();
    w.named('timetable.draft', { organization_id: SIBLING });
    const classes = await call(w, 'get', '/timetables/options/classes');
    const offerings = await call(
      w,
      'get',
      `/timetables/options/offerings?class_section_id=${SECTION}`,
    );
    expect(classes.body.data ?? []).toEqual([]);
    expect(offerings.body.items ?? []).toEqual([]);
  });

  it('a drafter of this school is offered its class section', async () => {
    const w = world();
    w.named('timetable.draft');
    const classes = await call(w, 'get', '/timetables/options/classes');
    const items = (classes.body.data ?? classes.body.items ?? classes.body) as {
      id: string;
    }[];
    expect(items.map((item) => item.id)).toEqual([SECTION]);
  });

  // A REQUIRED grant without a live second factor is refused before any work.
  it.each(ROUTES.filter(([capability]) => capability === 'timetable.publish'))(
    'refuses %s without a second factor: %s %s',
    async (capability, method, url, body) => {
      const w = world();
      w.named(capability);
      w.db.$queryRaw = () => Promise.resolve([]);
      const before = JSON.stringify(w.tables);
      const res = await call(w, method, url, body);
      expect(res.status).toBe(403);
      expect(JSON.stringify(w.tables)).toBe(before);
    },
  );

  it('FR-022-AC4 offers only the offerings mapped to the chosen class section', async () => {
    const w = world();
    w.named('timetable.draft');
    const mapped = await call(
      w,
      'get',
      `/timetables/options/offerings?class_section_id=${SECTION}`,
    );
    const other = await call(
      w,
      'get',
      `/timetables/options/offerings?class_section_id=${SECTION_SIBLING}`,
    );
    expect(mapped.body.items).toEqual([
      { id: OFFERING, label: 'BIT101 Networks, 2026/2027, semester 1' },
    ]);
    expect(other.body.items).toEqual([]);
  });
});
