/**
 * P5-43, over HTTP: the eight offering, prerequisite, section, workload and
 * waitlist routes over the real UniversityModule with its real guards and
 * services. The holder has a stored named grant and only a `teacher` role row,
 * which none of these routes admits. Only the session is stubbed. A holder is
 * proven to pass both the door and the service's own capability check by the
 * answer the empty school gives.
 */
import request = require('supertest');
import {
  grantWorld,
  moduleOver,
  refusals,
  SCHOOL,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { UniversityModule } from './university.module';

const ID = '40000000-0000-4000-8000-000000000001';
const base = { intent_id: 'i-1', organization_id: SCHOOL };
const WAITLIST = 'TERTIARY_WAITLIST_MANAGE';

interface Door {
  path: string;
  capability: string;
  method: 'get' | 'post';
  body: Row;
  /** The code the admitted holder reads from the empty school. */
  code: string;
}

const post = (
  path: string,
  capability: string,
  code: string,
  body: Row,
): Door => ({ path, capability, code, method: 'post', body });

const DOORS: Door[] = [
  post(
    '/tertiary/offering-publications',
    'TERTIARY_OFFERING_CREATE',
    'OFFERING_NOT_FOUND',
    {
      ...base,
      offering_id: ID,
      catalogue_publication_version: 1,
      programme_key: 'bsc',
      programme_version: 1,
      period_key: 'sem1',
      period_version: 1,
      delivery_provider: 'campus',
      category: 'core',
      capacity: { physical: 1, instructional: 1, safety: 1 },
      lecturer_ids: [],
    },
  ),
  post(
    '/tertiary/prerequisite-evaluations',
    'TERTIARY_PREREQUISITE_EVALUATE',
    'PREREQUISITE_SUBJECT_NOT_FOUND',
    {
      ...base,
      student_id: ID,
      course_key: 'cs101',
      catalogue_publication_version: 1,
    },
  ),
  post(
    '/tertiary/section-allocations',
    'TERTIARY_SECTION_PLACE',
    'SECTION_STUDENT_NOT_FOUND',
    {
      ...base,
      offering_id: ID,
      student_id: ID,
      section_id: ID,
      policy_version: 1,
    },
  ),
  post(
    '/tertiary/lecturer-workload/assignments',
    'TERTIARY_WORKLOAD_ASSIGN',
    'LECTURER_OR_OFFERING_NOT_FOUND',
    {
      ...base,
      staff_id: ID,
      offering_id: ID,
    },
  ),
  post(
    '/tertiary/lecturer-workload/assignments/end',
    'TERTIARY_WORKLOAD_ASSIGN',
    'LECTURER_ASSIGNMENT_NOT_FOUND',
    { ...base, assignment_id: ID },
  ),
  {
    path: `/tertiary/lecturer-workload?organization_id=${SCHOOL}&staff_id=${ID}`,
    capability: 'TERTIARY_WORKLOAD_VIEW',
    code: 'WORKLOAD_RULE_UNCONFIGURED',
    method: 'get',
    body: {},
  },
  post(
    '/tertiary/waitlist/positions',
    WAITLIST,
    'WAITLIST_OFFERING_NOT_PUBLISHED',
    {
      ...base,
      offering_id: ID,
      student_id: ID,
      rank: 1,
    },
  ),
  post(
    '/tertiary/waitlist/offers',
    WAITLIST,
    'WAITLIST_OFFERING_NOT_PUBLISHED',
    {
      organization_id: SCHOOL,
      offering_id: ID,
      release_id: ID,
    },
  ),
  post(
    `/tertiary/waitlist/offers/${ID}/response`,
    WAITLIST,
    'LEARNER_NOT_FOUND',
    {
      ...base,
      decision: 'accept',
    },
  ),
];

/** One open offer, so the response route reaches its capability check. */
const world = (): GrantWorld =>
  grantWorld({
    tertiary_waitlist_offers: [
      {
        id: ID,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: ID,
        student_id: ID,
        status: 'offered',
        expires_at: new Date('2099-01-01T00:00:00Z'),
        response_intent_id: null,
      },
    ],
  });

/** The doors of the second-factor ids in the closed catalogue. */
const stepped = (door: Door) =>
  ['TERTIARY_OFFERING_CREATE', 'TERTIARY_WORKLOAD_ASSIGN'].includes(
    door.capability,
  );

/** The provider's elevation of this session, the one row its read answers. */
function elevate(built: GrantWorld) {
  built.db.$queryRaw = () =>
    Promise.resolve([
      {
        factor_id: 'totp-1',
        elevated_at: new Date(),
        principal_epoch: 1,
        has_verified_factor: true,
      },
    ]);
}

async function call(
  built: GrantWorld,
  door: Door,
  secondFactor = stepped(door),
) {
  if (secondFactor) elevate(built);
  const app = await moduleOver(
    built,
    [UniversityModule],
    secondFactor ? { sessionId: 'session-1' } : {},
  );
  try {
    const agent = request(app.getHttpServer() as never);
    return door.method === 'get'
      ? await agent.get(door.path)
      : await agent.post(door.path).send(door.body);
  } finally {
    await app.close();
  }
}

describe.each(DOORS)('P5-43 grant door $method $path', (door) => {
  it('admits a stored grant holder past the door and the service check', async () => {
    const built = world();
    built.named(door.capability);
    const answer = await call(built, door);
    // What the empty school answers once the caller is admitted.
    expect(answer.status).toBe(422);
    expect(answer.body).toMatchObject({ code: door.code });
  });

  it.each(refusals(door.capability))('refuses %s', async (_name, arrange) => {
    const built = world();
    arrange(built);
    expect((await call(built, door)).status).toBe(403);
    expect(built.rows('audit_logs')).toHaveLength(0);
  });

  if (stepped(door)) {
    it('refuses the same holder without a second factor', async () => {
      const built = world();
      built.named(door.capability);
      expect((await call(built, door, false)).status).toBe(403);
    });
  }

  it('refuses the grant of another act', async () => {
    const built = world();
    built.named('TERTIARY_BROWSE');
    expect((await call(built, door)).status).toBe(403);
  });
});
