import { Server } from 'node:http';
/**
 * Feature 77 FR-029 / FR-030 / FR-031 over HTTP: the four policy reads, the six
 * governance decision routes, and publish and withdraw from another school. The
 * real UniversityModule with its real guards and services over stored
 * access_grants rows; nobody holds a user_roles row. Only the session is
 * stubbed.
 */
import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import request from 'supertest';
import {
  moduleOver,
  OTHER_TENANT,
  PERSON,
  refusals,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { values } from './examination-policies/policy-test.spec-helper';
import {
  approverWorld,
  atDay,
  PROGRAMME,
  publish,
  SECOND,
  sent,
} from './research-policy-world.spec-helper';
import { UniversityModule } from './university.module';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({}),
}));

const POLICIES = '/university/governance/research-policies';
const DECISIONS = '/university/governance/research-decisions';
const READ_POLICY = 'university.research_policy.read';
const RECORD = 'university.research_decision.record';
const READ_DECISION = 'university.research_decision.read';
const PUBLISH = 'university.research_policy.publish';
const FAMILY = 'examiner_rules';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const STAFF = '33333333-3333-4333-8333-333333333333';
const RESOURCE = '88888888-8888-4888-8888-888888888888';
const CAPABILITY = 'research.examiner.appoint';
const SUPPORT: Row = {
  actorSub: '90000000-0000-4000-8000-000000000001',
  impersonationSessionId: '90000000-0000-4000-8000-000000000002',
};

@Module({
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
  ],
})
class Validation {}

async function call(
  built: GrantWorld,
  method: 'get' | 'post',
  url: string,
  data: object,
  user: Row = {},
) {
  const app = await moduleOver(built, [UniversityModule, Validation], {
    sessionId: 'session-1',
    ...user,
  });
  try {
    const server: unknown = app.getHttpServer();
    if (!(server instanceof Server)) throw new Error('HTTP server required');
    const agent = request(server);
    return method === 'get'
      ? await agent.get(url).query(data)
      : await agent.post(url).send(data);
  } finally {
    await app.close();
  }
}

/** The ways the holder of `capability` must be refused at SCHOOL. */
function refused(capability: string) {
  return [
    ...refusals(capability).map(
      ([name, arrange]) => [name, arrange, {} as Row] as const,
    ),
    [
      'a support session',
      (built: GrantWorld) => built.named(capability),
      SUPPORT,
    ] as const,
  ];
}

function world() {
  atDay('2030-01-01');
  const built = approverWorld([
    FAMILY,
    'university.research_panels',
    'university.research_capabilities',
  ]);
  built.rows('academic_programs').push({
    id: PROGRAMME,
    tenant_id: TENANT,
    name: 'Doctor of Philosophy',
    code: 'PHD',
    academic_departments: {
      tenant_id: TENANT,
      faculties: { tenant_id: TENANT, organization_id: SCHOOL },
    },
  });
  built.rows('research_projects').push({
    id: PROJECT,
    tenant_id: TENANT,
    student_program_enrollments: {
      tenant_id: TENANT,
      programs: { tenant_id: TENANT, organization_id: SCHOOL },
    },
  });
  built.rows('staff').push({
    id: STAFF,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    user_id: SECOND,
    deleted_at: null,
  });
  return built;
}

afterEach(() => jest.useRealTimers());

/** A publication in force and a later draft, both written over HTTP. */
async function policies() {
  const built = world();
  const published = await publish(built, FAMILY, '2030-01-02');
  const draft = await call(built, 'post', `${POLICIES}/${FAMILY}/drafts`, {
    ...sent('2030-02-01'),
    expected_head_id: published.id,
    values: values[FAMILY],
  });
  expect(draft.status).toBe(200);
  atDay('2030-01-03');
  return { built, published, draft: draft.body as { id: string } };
}

const scoped = { organization_id: SCHOOL, programme_id: PROGRAMME };

describe('policy read routes', () => {
  const routes: [
    string,
    (published: string) => [string, object],
    (published: string, draft: string) => object,
  ][] = [
    [
      'programmes',
      () => [`${POLICIES}/programmes`, { organization_id: SCHOOL }],
      () => ({ items: [expect.objectContaining({ id: PROGRAMME })] }),
    ],
    [
      'list drafts',
      () => [`${POLICIES}/${FAMILY}/drafts`, scoped],
      (_published, draft) => ({
        items: expect.arrayContaining([
          expect.objectContaining({ id: draft }),
        ]) as unknown,
      }),
    ],
    [
      'current',
      () => [`${POLICIES}/${FAMILY}/current`, scoped],
      (published) => ({ id: published }),
    ],
    [
      'version',
      (published) => [`${POLICIES}/${FAMILY}/versions/${published}`, scoped],
      (published) => ({ id: published }),
    ],
  ];

  describe.each(routes)('%s', (_name, target, expected) => {
    it('admits a holder of the stored read grant', async () => {
      const { built, published, draft } = await policies();
      built.named(READ_POLICY);

      const answer = await call(built, 'get', ...target(published.id));

      expect(answer.status).toBe(200);
      expect(answer.body).toMatchObject(expected(published.id, draft.id));
    });

    it.each(refused(READ_POLICY))(
      'refuses %s',
      async (_case, arrange, user) => {
        const { built, published } = await policies();
        arrange(built);

        const answer = await call(built, 'get', ...target(published.id), user);

        expect([403, 404]).toContain(answer.status);
      },
    );
  });
});

describe('publish and withdraw from another school', () => {
  const elsewhere: [string, Row][] = [
    ['a sibling school', { organization_id: SIBLING }],
    ['another tenant', { tenant_id: OTHER_TENANT }],
  ];

  it.each(elsewhere)(
    'refuses a publish grant held at %s',
    async (_name, where) => {
      const built = world();
      built.named('university.research_policy.draft');
      const draft = await call(built, 'post', `${POLICIES}/${FAMILY}/drafts`, {
        ...sent('2030-01-02'),
        values: values[FAMILY],
      });
      expect(draft.status).toBe(200);
      built.named(PUBLISH, { principal_id: SECOND, ...where });

      const answer = await call(
        built,
        'post',
        `${POLICIES}/${FAMILY}/publications`,
        { ...sent('2030-01-02'), draft_id: (draft.body as Row).id },
        { sub: SECOND },
      );

      expect([403, 404]).toContain(answer.status);
      expect(built.rows('research_policy_events')).toHaveLength(1);
      expect(built.rows(FAMILY)).toEqual([]);
    },
  );

  it.each(elsewhere)(
    'refuses a withdrawal by a publish grant held at %s',
    async (_name, where) => {
      const built = world();
      const published = await publish(built, FAMILY, '2030-01-02');
      built.named(PUBLISH, where);

      const answer = await call(
        built,
        'post',
        `${POLICIES}/${FAMILY}/withdrawals`,
        { ...sent('2030-01-04'), expected_head_id: published.id },
      );

      expect([403, 404]).toContain(answer.status);
      expect(built.rows('research_policy_events')).toHaveLength(2);
    },
  );
});

describe('policy writes in a support session', () => {
  it.each([
    ['drafts', 'university.research_policy.draft'],
    ['publications', PUBLISH],
    ['withdrawals', PUBLISH],
  ])('refuses %s', async (path, capability) => {
    const built = world();
    built.named(capability);

    const answer = await call(
      built,
      'post',
      `${POLICIES}/${FAMILY}/${path}`,
      { ...sent('2030-01-02'), values: values[FAMILY] },
      SUPPORT,
    );

    expect(answer.status).toBe(403);
    expect(built.rows('research_policy_events')).toEqual([]);
  });
});

const decision = (extra: object) => ({
  organization_id: SCHOOL,
  subject_user_id: SECOND,
  intent_id: '99999999-9999-4999-8999-999999999999',
  reason: 'institution review',
  evidence: 'minutes-1',
  provenance: 'institution committee',
  valid_from: '2030-01-02T00:00:00Z',
  valid_to: '2031-01-01T00:00:00Z',
  ...extra,
});

/** The row an ending or revocation names. */
function storedSeat(built: GrantWorld, table: string, extra: Row) {
  built.rows(table).push({
    id: RESOURCE,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    valid_from: new Date('2020-01-01T00:00:00Z'),
    valid_to: new Date('2031-01-01T00:00:00Z'),
    ...extra,
  });
}

const DECISION_WRITES: [string, object, (built: GrantWorld) => void, string][] =
  [
    ['appointments', { project_id: PROJECT }, () => undefined, 'appoint'],
    [
      'endings',
      { project_id: PROJECT, resource_id: RESOURCE },
      (built) =>
        storedSeat(built, 'research_panel_members', {
          project_id: PROJECT,
          staff_id: STAFF,
        }),
      'end',
    ],
    ['capability-issues', { capability: CAPABILITY }, () => undefined, 'issue'],
    [
      'capability-revocations',
      { capability: CAPABILITY, resource_id: RESOURCE },
      (built) =>
        storedSeat(built, 'research_capability_grants', {
          user_id: SECOND,
          capability: CAPABILITY,
          revoked_at: null,
        }),
      'revoke',
    ],
  ];

describe.each(DECISION_WRITES)(
  'decision route %s',
  (path, extra, stored, action) => {
    const send = (built: GrantWorld, user: Row = {}) =>
      call(built, 'post', `${DECISIONS}/${path}`, decision(extra), user);

    it('admits a named approver holding the stored record grant', async () => {
      const built = world();
      stored(built);
      built.named(RECORD);

      const proofs = built.rows('session_reauth_proofs');
      const fresh = proofs.splice(0);
      expect((await send(built)).status).toBe(403);
      proofs.push(
        ...fresh.map((row) => ({
          ...row,
          authenticated_at: new Date('2020-01-01'),
        })),
      );
      expect((await send(built)).status).toBe(403);
      expect(built.rows('research_governance_decisions')).toHaveLength(0);
      proofs.splice(0, proofs.length, ...fresh);
      const answer = await send(built);

      expect(answer.status).toBe(200);
      expect((await send(built)).status).toBe(200);
      proofs.length = 0;
      expect((await send(built)).status).toBe(403);
      expect(built.rows('research_governance_decisions')).toEqual([
        expect.objectContaining({
          action,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          actor_id: PERSON,
          subject_user_id: SECOND,
        }),
      ]);
    });

    it.each(refused(RECORD))('refuses %s', async (_case, arrange, user) => {
      const built = world();
      stored(built);
      arrange(built);

      const answer = await send(built, user);

      expect([403, 404]).toContain(answer.status);
      expect(built.rows('research_governance_decisions')).toEqual([]);
    });
  },
);

describe.each(['current', 'version'])('decision read %s', (route) => {
  /** A capability issued over HTTP, then in force. */
  async function issued() {
    const built = world();
    built.named(RECORD);
    const answer = await call(
      built,
      'post',
      `${DECISIONS}/capability-issues`,
      decision({ capability: CAPABILITY }),
    );
    expect(answer.status).toBe(200);
    atDay('2030-01-03');
    const row = answer.body as { id: string; resource_id: string };
    const target: [string, object] =
      route === 'current'
        ? [
            `${DECISIONS}/current`,
            {
              organization_id: SCHOOL,
              resource_id: row.resource_id,
              action: 'issue',
            },
          ]
        : [`${DECISIONS}/versions/${row.id}`, { organization_id: SCHOOL }];
    return { built, row, target };
  }

  it('admits a named approver holding the stored read grant', async () => {
    const { built, row, target } = await issued();
    built.named(READ_DECISION);

    const answer = await call(built, 'get', ...target);

    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ id: row.id, action: 'issue' });
  });

  it.each(refused(READ_DECISION))(
    'refuses %s',
    async (_case, arrange, user) => {
      const { built, target } = await issued();
      arrange(built);

      const answer = await call(built, 'get', ...target, user);

      expect([403, 404]).toContain(answer.status);
    },
  );
});

it.each(['publications', 'withdrawals'])(
  'rechecks fresh proof on %s and on replay',
  async (path) => {
    const { built, published, draft } = await policies();
    const publishing = path === 'publications';
    if (!publishing) built.named(PUBLISH);
    const body = {
      ...sent('2030-02-01'),
      expected_head_id: published.id,
      ...(publishing ? { draft_id: draft.id } : {}),
    };
    const send = () =>
      call(built, 'post', `${POLICIES}/${FAMILY}/${path}`, body, {
        sub: publishing ? SECOND : PERSON,
      });
    const proofs = built.rows('session_reauth_proofs');
    const fresh = proofs.splice(0);
    expect((await send()).status).toBe(403);
    proofs.push(
      ...fresh.map((row) => ({
        ...row,
        authenticated_at: new Date('2020-01-01'),
      })),
    );
    expect((await send()).status).toBe(403);
    expect(built.rows('research_policy_events')).toHaveLength(3);
    proofs.splice(0, proofs.length, ...fresh);
    expect((await send()).status).toBe(200);
    expect((await send()).status).toBe(200);
    proofs.length = 0;
    expect((await send()).status).toBe(403);
    expect(built.rows('research_policy_events')).toHaveLength(4);
  },
);

it('exposes the scheduled head and only offers the latest draft', async () => {
  const built = world();
  const head = await publish(built, FAMILY, '2030-06-01');
  built.named(READ_POLICY, { principal_id: SECOND });
  for (const day of ['2030-07-01', '2030-08-01']) {
    const result = await call(built, 'post', `${POLICIES}/${FAMILY}/drafts`, {
      ...sent(day),
      expected_head_id: head.id,
      values: values[FAMILY],
    });
    expect(result.status).toBe(200);
  }
  const result = await call(
    built,
    'get',
    `${POLICIES}/${FAMILY}/drafts`,
    scoped,
    { sub: SECOND },
  );
  expect(result.status).toBe(200);
  expect(result.body).toMatchObject({
    scheduled: {
      id: head.id,
      version: 2,
      valid_from: '2030-06-01T00:00:00.000Z',
    },
    items: expect.arrayContaining(
      [
        { version: 4, publishable: true },
        { version: 3, publishable: false },
      ].map((item) => expect.objectContaining(item)),
    ),
  });
});
