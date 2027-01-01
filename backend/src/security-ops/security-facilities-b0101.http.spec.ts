/**
 * Feature 33 (AC-J129-3, AC-J130-3, AC-J130-4, AC-J132-4) over HTTP with the
 * real guards and the real idempotency interceptor: each publication asks for
 * a fresh step-up, a stored answer is not replayed without one, a guard round
 * records its school, and a round with none is never issued on. Only the
 * session and the database are stood in for; every holder is a stored grant.
 */
import { randomUUID } from 'node:crypto';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ApproverGrantsHttpModule } from '../approver-grants/approver-grants-http.module';
import {
  ADMIN,
  END,
  NOW,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { table } from '../auth/role-grants/named-grant-route.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { GovernedFakeDb } from '../common/security-content/governed-fake-db.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityGovernanceModule } from './security-governance.module';
import { SecurityOpsModule } from './security-ops.module';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { ELEVATION_ROW, isElevationRead } from './security-step-up.spec-helper';
import { stepUpRequired } from './security-step-up.helper';

const SECOND = '30000000-0000-4000-8000-0000000000a3';
const SIBLING_ADMIN = '30000000-0000-4000-8000-0000000000a1';
const SIBLING_APPOINTEE = '30000000-0000-4000-8000-0000000000a2';
const SESSION = 'session-fresh';
const TYPE_FAMILY = 'security.work_order_types';
const TYPES = '/security-ops/work-order-types';
const SECURITY_TABLES = new Set<string | symbol>([
  'facility_work_orders',
  'facility_work_order_types',
  'facility_work_order_events',
  'facility_work_order_type_drafts',
  'facility_work_order_safety_decisions',
  'security_incidents',
  'security_entry_procedures',
  'security_entry_procedure_drafts',
  'security_entry_procedure_publications',
  'security_retention_policies',
  'security_retention_policy_drafts',
  'security_retention_policy_publications',
  'audit_facts',
  'security_rounds',
  'security_round_assignments',
  'security_round_assignment_revocations',
]);

let app: INestApplication;
let idempotencyTable: ReturnType<typeof idempotency>;
let w: ReturnType<typeof world>;
let records: GovernedFakeDb;
let caller: string;
let session: Record<string, unknown>;
let elevated: boolean;
/** How many elevation reads answer before the proof runs out. */
let readsLeft: number;
let factorProven: boolean;
/** What happens while the writer waits for its lock. */
let whileWaiting: () => void;

/** A staff member of a school by a stored role grant, never a role label. */
function member(id: string, school: string) {
  const profiles = w.db.profiles.rows as Record<string, unknown>[];
  const found = profiles.find((row) => row.id === id);
  if (found) found.organization_id = school;
  else
    profiles.push({
      id,
      tenant_id: TENANT,
      organization_id: school,
      status: 'active',
    });
  w.seed({ principal_id: id, organization_id: school, role: 'teacher' });
}

/** A stored named school grant, as the school-capability route writes it. */
function holds(id: string, capability: string, school = SCHOOL) {
  w.seed({
    principal_id: id,
    organization_id: school,
    role: null,
    operations: [capability],
  });
}

/** The unique insert and compare-and-set the interceptor relies on. */
function idempotency() {
  const store = new Map<string, Record<string, unknown>>();
  const same = (key: string, want: unknown) =>
    JSON.stringify(store.get(key)?.response) === JSON.stringify(want);
  type Cas = { where: { key: string; response: { equals: unknown } } };
  return {
    create: ({ data }: { data: Record<string, unknown> }) => {
      const key = data.key as string;
      if (store.has(key))
        return Promise.reject(
          Object.assign(new Error('unique'), { code: 'P2002' }),
        );
      store.set(key, { ...data });
      return Promise.resolve({});
    },
    findFirst: ({ where }: { where: { key: string } }) =>
      Promise.resolve(store.get(where.key) ?? null),
    update: ({ where, data }: { where: { key: string }; data: object }) => {
      store.set(where.key, { ...store.get(where.key), ...data });
      return Promise.resolve({});
    },
    updateMany: ({ where, data }: Cas & { data: object }) => {
      if (!same(where.key, where.response.equals))
        return Promise.resolve({ count: 0 });
      store.set(where.key, { ...store.get(where.key), ...data });
      return Promise.resolve({ count: 1 });
    },
    deleteMany: ({ where }: Cas) => {
      if (!same(where.key, where.response.equals))
        return Promise.resolve({ count: 0 });
      store.delete(where.key);
      return Promise.resolve({ count: 1 });
    },
  };
}

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

beforeEach(async () => {
  idempotencyTable = idempotency();
  w = world();
  records = new GovernedFakeDb();
  session = {};
  elevated = true;
  readsLeft = Infinity;
  factorProven = false;
  whileWaiting = () => undefined;
  (w.db.user_roles.rows as unknown[]).length = 0;
  for (const id of [ADMIN, PERSON, OTHER, SECOND]) member(id, SCHOOL);
  member(SIBLING_ADMIN, SIBLING);
  member(SIBLING_APPOINTEE, SIBLING);
  w.seed({ principal_id: SIBLING_ADMIN, organization_id: SIBLING });
  // The route grant reader filters on operators only this table models.
  const grants = table(w.db.access_grants.rows as Record<string, unknown>[]);
  const prisma: object = new Proxy(w.db, {
    get(target, property) {
      if (property === 'access_grants')
        return {
          ...target.access_grants,
          findMany: grants.findMany,
          findFirst: grants.findFirst,
        };
      if (property === '$queryRaw')
        return (query: unknown, ...rest: unknown[]) =>
          isElevationRead(query)
            ? Promise.resolve(
                elevated && readsLeft-- > 0 ? [ELEVATION_ROW()] : [],
              )
            : ((
                Reflect.get(target, property) as
                  ((...a: unknown[]) => unknown) | undefined
              )?.(query, ...rest) ?? Promise.resolve([]));
      if (SECURITY_TABLES.has(property))
        return Reflect.get(records.client, property) as unknown;
      if (property === '$transaction')
        return (work: (tx: unknown) => unknown) => {
          whileWaiting();
          return Promise.resolve(work(prisma));
        };
      if (property === 'idempotency_keys') return idempotencyTable;
      // The naming route asks for a recent re-authentication.
      if (property === 'session_reauth_proofs')
        return {
          findFirst: () =>
            Promise.resolve({
              authenticated_at: new Date(),
              method: 'password',
            }),
        };
      return Reflect.get(target, property) as unknown;
    },
  });
  const moduleRef = await Test.createTestingModule({
    imports: [
      PrismaModule,
      ApproverGrantsHttpModule,
      SecurityOpsModule,
      SecurityGovernanceModule,
    ],
    providers: [{ provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor }],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const http = context.switchToHttp().getRequest<{ user: object }>();
        http.user = {
          sub: caller,
          tenant_id: TENANT,
          sessionId: SESSION,
          ...session,
        };
        // Stands in for the request snapshot the global guards build.
        attachSnapshot(http, {
          kind: 'request',
          subjectId: caller,
          mfa: { sessionProven: factorProven },
        } as never);
        return true;
      },
    })
    .compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
});
afterEach(() => app.close());

const http = () => request(app.getHttpServer());

/** The school administrator names a person, on the product's own route. */
async function name(
  family: string,
  person: string,
  by = ADMIN,
  school = SCHOOL,
): Promise<string> {
  caller = by;
  const answer = await http()
    .post(`/access/schools/${school}/approvers`)
    .set('Idempotency-Key', randomUUID())
    .send({
      intent_id: randomUUID(),
      family,
      person_id: person,
      effective_from: NOW.toISOString(),
      effective_to: END.toISOString(),
      reason: 'Appointed by the school board',
    })
    .expect(201);
  return (answer.body as { id: string }).id;
}

const codeOf = (body: unknown) =>
  (body as { error: { code: string } }).error.code;
/** Withdraws every grant a person holds, as its own rows. */
function withdraw(person: string) {
  for (const row of w.db.access_grants.rows as Record<string, unknown>[])
    if (row.principal_id === person)
      (w.db.access_grant_revocations.rows as Record<string, unknown>[]).push({
        tenant_id: TENANT,
        organization_id: row.organization_id,
        grant_id: row.id,
      });
}
const later = () => new Promise((done) => setTimeout(done, 5));

const key = () => randomUUID();
const post = (url: string, body: object, intent = key()) =>
  http().post(url).set('Idempotency-Key', intent).send(body);
const ENTRY = '/security-ops/entry-procedures';
const RETENTION = '/security-ops/retention-policies';
const GUARD = '/security-ops/guard-rounds';
const at = (school: string) => `${GUARD}/schools/${school}`;
const ISSUE = '/security-ops/round-appointments';

const entryBody = () => ({
  intent_id: randomUUID(),
  reason: 'Term one',
  required_fields: ['phone'],
  retention_class: 'visitor',
  day_boundary_minutes: 0,
});

async function drafted(url: string, body: object, by = PERSON) {
  caller = by;
  const answer = await post(url, body).expect(201);
  return (answer.body as { id: string }).id;
}

describe.each([
  {
    act: 'entry procedure',
    family: 'security.entry_procedures',
    draft: () =>
      drafted(`${ENTRY}/drafts`, entryBody()).then(
        (id) => `${ENTRY}/drafts/${id}/publish`,
      ),
    publishBody: () => ({ intent_id: randomUUID(), reason: 'Reviewed' }),
    rows: 'security_entry_procedures',
  },
  {
    act: 'retention policy',
    family: 'security.retention_policy',
    draft: () =>
      drafted(`${RETENTION}/drafts`, {
        intent_id: randomUUID(),
        reason: 'Term one',
        record_kind: 'visitor_entry',
        retention_class: 'visitor',
        period_days: 30,
      }).then((id) => `${RETENTION}/drafts/${id}/publish`),
    publishBody: () => ({ intent_id: randomUUID(), reason: 'Reviewed' }),
    rows: 'security_retention_policies',
  },
  {
    act: 'work-order type',
    family: TYPE_FAMILY,
    draft: () =>
      drafted(`${TYPES}/drafts`, {
        intent_id: randomUUID(),
        type_code: 'repair',
        required_evidence_kinds: ['photo'],
        expected_version: 0,
      }).then((id) => `${TYPES}/drafts/${id}/publish`),
    publishBody: () => ({ intent_id: randomUUID() }),
    rows: 'facility_work_order_types',
  },
])('AC step-up: publishing a $act', ({ family, draft, publishBody, rows }) => {
  let url: string;
  beforeEach(async () => {
    holds(PERSON, 'security.visitor.record');
    holds(PERSON, 'facility.workorder.manage');
    url = await draft();
    holds(SECOND, 'facility.workorder.manage');
    await name(family, SECOND);
    caller = SECOND;
  });

  it('asks for the factor, writes nothing, and admits the same intent after it', async () => {
    const body = publishBody();
    elevated = false;
    const refused = await post(url, body, body.intent_id).expect(403);
    expect(codeOf(refused.body)).toBe('SECURITY.STEP_UP.REQUIRED');
    expect(records.rows(rows)).toHaveLength(0);
    elevated = true;
    await post(url, body, body.intent_id).expect(201);
    expect(records.rows(rows)).toHaveLength(1);
  });

  it('writes nothing when the authority is withdrawn during the wait, and replays nothing after it', async () => {
    const body = publishBody();
    whileWaiting = () => withdraw(SECOND);
    await post(url, body, body.intent_id).expect(403);
    expect(records.rows(rows)).toHaveLength(0);

    whileWaiting = () => undefined;
    (w.db.access_grant_revocations.rows as unknown[]).length = 0;
    await post(url, body, body.intent_id).expect(201);
    withdraw(SECOND);
    await post(url, body, body.intent_id).expect(403);
    expect(records.rows(rows)).toHaveLength(1);
  });

  it('refuses a label only, the sibling school, another tenant, a support session and the drafter', async () => {
    const refused = async () => {
      const answer = await post(url, publishBody());
      expect([403, 404]).toContain(answer.status);
    };
    caller = OTHER; // a teacher role, no grant and no naming
    await refused();
    caller = SIBLING_APPOINTEE;
    await refused();
    caller = SECOND;
    session = { tenant_id: '20000000-0000-4000-8000-000000000009' };
    await refused();
    session = {
      actorSub: ADMIN,
      impersonationSessionId: '60000000-0000-4000-8000-000000000001',
    };
    await refused();
    session = {};
    await name(family, PERSON);
    caller = PERSON;
    await refused();
    expect(records.rows(rows)).toHaveLength(0);
  });

  it('replays no stored answer once the factor has run out', async () => {
    const body = publishBody();
    await post(url, body, body.intent_id).expect(201);
    elevated = false;
    const replay = await post(url, body, body.intent_id).expect(403);
    expect(codeOf(replay.body)).toBe('SECURITY.STEP_UP.REQUIRED');
    expect(records.rows(rows)).toHaveLength(1);
  });

  it('reads the factor again under the lock, and leaves the key free', async () => {
    const body = publishBody();
    readsLeft = 2; // the guard and the entry check pass; the writer's does not
    const refused = await post(url, body, body.intent_id).expect(403);
    expect(codeOf(refused.body)).toBe('SECURITY.STEP_UP.REQUIRED');
    expect(records.rows(rows)).toHaveLength(0);
    readsLeft = Infinity;
    await post(url, body, body.intent_id).expect(201);
  });
});

describe('AC step-up: drafting an incident-evidence retention policy', () => {
  const body = () => ({
    intent_id: randomUUID(),
    reason: 'Term one',
    record_kind: 'incident_evidence',
    retention_class: 'incident',
    period_days: 30,
  });

  it('asks a holder for the factor, also when it runs out before the write', async () => {
    holds(PERSON, 'security.incident.review');
    caller = PERSON;
    factorProven = true; // the request snapshot alone proves nothing
    for (const reads of [0, 1]) {
      readsLeft = reads;
      const refused = await post(`${RETENTION}/drafts`, body()).expect(403);
      expect(codeOf(refused.body)).toBe('SECURITY.STEP_UP.REQUIRED');
    }
    expect(records.rows('security_retention_policy_drafts')).toHaveLength(0);
  });
});

describe('AC a step-up refusal says nothing had an effect', () => {
  it('carries provenNoEffect', () => {
    expect(stepUpRequired()).toMatchObject({ provenNoEffect: true });
  });
});

describe('AC a safety decision after the naming is withdrawn', () => {
  const ORDER = '50000000-0000-4000-8000-000000000001';
  const url = `/security-ops/work-orders/${ORDER}/safety-decisions`;
  const decisions = () => records.rows('facility_work_order_safety_decisions');

  it('writes nothing during the wait, replays nothing after it, and refuses another tenant', async () => {
    records.rows('facility_work_orders').push({
      id: ORDER,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      created_by: ADMIN,
      assignee_id: null,
      completed_by: null,
      linked_security_incident_id: null,
    });
    await name('security.facility_safety', PERSON);
    caller = PERSON;
    const body = { id: randomUUID(), decision: 'not_safe' };

    session = { tenant_id: '20000000-0000-4000-8000-000000000009' };
    const foreign = await post(url, body);
    expect([403, 404]).toContain(foreign.status);
    session = {};

    whileWaiting = () => withdraw(PERSON);
    await post(url, body, body.id).expect(403);
    expect(decisions()).toHaveLength(0);

    whileWaiting = () => undefined;
    (w.db.access_grant_revocations.rows as unknown[]).length = 0;
    await post(url, body, body.id).expect(201);
    withdraw(PERSON);
    await post(url, body, body.id).expect(403);
    expect(decisions()).toHaveLength(1);
  });
});

describe('AC newest draft only', () => {
  it('refuses the older of two drafts of one version', async () => {
    holds(PERSON, 'security.visitor.record');
    const first = await drafted(`${ENTRY}/drafts`, entryBody());
    await later();
    await drafted(`${ENTRY}/drafts`, { ...entryBody(), reason: 'Again' });
    await name('security.entry_procedures', SECOND);
    caller = SECOND;
    const body = { intent_id: randomUUID(), reason: 'Reviewed' };
    const refused = await post(`${ENTRY}/drafts/${first}/publish`, body).expect(
      409,
    );
    expect(codeOf(refused.body)).toBe('SECURITY.VERSION.STALE');
    expect(records.rows('security_entry_procedures')).toHaveLength(0);
  });
});

const round = (extra: object = {}) => ({
  id: randomUUID(),
  checkpoint: 'Main gate',
  ...extra,
});
const rounds = () => records.rows('security_rounds');

describe('AC a guard round records its school', () => {
  beforeEach(() => {
    (w.db.organizations.rows as Record<string, unknown>[]).forEach(
      (row) => (row.name ??= 'School'),
    );
  });

  it('records the one school of a grant-only guard, and replays one intent', async () => {
    holds(PERSON, 'security.round.record');
    caller = PERSON;
    const body = round();
    await post(at(SCHOOL), body).expect(201);
    expect(rounds()).toEqual([
      expect.objectContaining({
        organization_id: SCHOOL,
        officer_id: PERSON,
        tenant_id: TENANT,
      }),
    ]);
    const again = await post(at(SCHOOL), body).expect(201);
    expect(again.body).toMatchObject({ replayed: true });
    const changed = await post(at(SCHOOL), {
      ...body,
      checkpoint: 'Store',
    }).expect(409);
    expect(codeOf(changed.body)).toBe('SECURITY_ROUND_INTENT_REUSED');
    expect(rounds()).toHaveLength(1);
  });

  it('offers a guard of two schools exactly those, and records the one named', async () => {
    holds(PERSON, 'security.round.record');
    w.seed({ principal_id: PERSON, organization_id: SIBLING, role: 'teacher' });
    holds(PERSON, 'security.round.record', SIBLING);
    caller = PERSON;
    const listed = await http().get(`${GUARD}/schools`).expect(200);
    const ids = (listed.body as { data: { id: string }[] }).data.map(
      (s) => s.id,
    );
    expect(ids.sort()).toEqual([SCHOOL, SIBLING].sort());
    await post(at(SIBLING), round()).expect(201);
    expect(rounds()).toEqual([
      expect.objectContaining({ organization_id: SIBLING }),
    ]);
  });

  it('refuses no grant, a label only, another school, another tenant and a support session', async () => {
    caller = PERSON; // a teacher role and no grant
    await post(at(SCHOOL), round()).expect(403);
    await http().get(`${GUARD}/schools`).expect(403);
    holds(PERSON, 'security.round.record');
    const other = await post(at(SIBLING), round()).expect(403);
    expect(codeOf(other.body)).toBe('SECURITY_ROUND_SCHOOL_NOT_GRANTED');
    session = { tenant_id: '20000000-0000-4000-8000-000000000009' };
    await post(at(SCHOOL), round()).expect(403);
    session = {
      actorSub: ADMIN,
      impersonationSessionId: '60000000-0000-4000-8000-000000000001',
    };
    await post(at(SCHOOL), round()).expect(403);
    expect(rounds()).toEqual([]);
  });
});

describe('AC a guard round reads its factor under the lock', () => {
  it('refuses a factor-bound grant once the store has no live proof', async () => {
    holds(PERSON, 'security.round.record');
    const grant = (w.db.access_grants.rows as Record<string, unknown>[]).find(
      (row) => row.principal_id === PERSON && row.role === null,
    )!;
    grant.mfa_condition = 'REQUIRED';
    caller = PERSON;
    factorProven = true; // the request snapshot alone proves nothing
    elevated = false;
    await post(at(SCHOOL), round()).expect(403);
    expect(rounds()).toEqual([]);
    elevated = true;
    await post(at(SCHOOL), round()).expect(201);
  });
});

describe('AC a guard round after its grant is withdrawn', () => {
  it('writes nothing during the wait and replays nothing afterwards', async () => {
    holds(PERSON, 'security.round.record');
    caller = PERSON;
    const body = round();
    whileWaiting = () => withdraw(PERSON);
    await post(at(SCHOOL), body, body.id).expect(403);
    expect(rounds()).toEqual([]);

    whileWaiting = () => undefined;
    (w.db.access_grant_revocations.rows as unknown[]).length = 0;
    await post(at(SCHOOL), body, body.id).expect(201);
    withdraw(PERSON);
    await post(at(SCHOOL), body, body.id).expect(403);
    expect(rounds()).toHaveLength(1);
  });
});

describe('AC the guard list of the issue screen', () => {
  it('offers no guard whose grant was withdrawn', async () => {
    holds(PERSON, 'security.round.record');
    await name('security.round_assignments', SECOND);
    caller = SECOND;
    const offered = async () =>
      (
        (await http().get(`${ISSUE}/officers`).expect(200)).body as {
          data: { id: string }[];
        }
      ).data.map((row) => row.id);
    expect(await offered()).toContain(PERSON);
    const grant = (w.db.access_grants.rows as Record<string, unknown>[]).find(
      (row) => row.principal_id === PERSON && row.role === null,
    )!;
    (w.db.access_grant_revocations.rows as Record<string, unknown>[]).push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grant_id: grant.id,
    });
    expect(await offered()).not.toContain(PERSON);
  });
});

describe('AC a round with no school recorded is never issued on', () => {
  const OLD = '80000000-0000-4000-8000-00000000000a';
  const issue = (roundId: string) => ({
    id: randomUUID(),
    round_id: roundId,
    officer_id: PERSON,
    window_start: NOW.toISOString(),
    window_end: END.toISOString(),
    required_checkpoints: ['Main gate'],
    require_location_fix: false,
    require_capture_in_window: true,
    allow_late: false,
    reason_reference: 'plan-1',
    evidence_reference: 'note-1',
  });

  beforeEach(async () => {
    holds(PERSON, 'security.round.record');
    rounds().push({
      id: OLD,
      tenant_id: TENANT,
      organization_id: null,
      officer_id: PERSON,
      checkpoint: 'Old gate',
      round_time: new Date(0),
      created_at: new Date(0),
    });
    await name('security.round_assignments', SECOND);
  });

  it('lists it as not recorded beside the school’s rounds, and refuses it', async () => {
    caller = PERSON;
    const body = round();
    await post(at(SCHOOL), body).expect(201);
    caller = SECOND;
    const listed = await http().get(`${ISSUE}/rounds`).expect(200);
    expect((listed.body as { data: unknown[] }).data).toEqual([
      expect.objectContaining({ id: body.id, school_recorded: true }),
      expect.objectContaining({ id: OLD, school_recorded: false }),
    ]);
    const officers = await http().get(`${ISSUE}/officers`).expect(200);
    expect((officers.body as { data: { id: string }[] }).data).toEqual([
      expect.objectContaining({ id: PERSON }),
    ]);
    const refused = await post(ISSUE, issue(OLD)).expect(409);
    expect(codeOf(refused.body)).toBe('SECURITY_ROUND_SCHOOL_NOT_RECORDED');
    await post(ISSUE, issue(body.id)).expect(201);
    expect(records.rows('security_round_assignments')).toHaveLength(1);
  });

  it('issues and revokes nothing once the naming is withdrawn, also as a replay', async () => {
    caller = PERSON;
    const recorded = round();
    await post(at(SCHOOL), recorded).expect(201);
    caller = SECOND;
    const body = issue(recorded.id);
    const assignments = () => records.rows('security_round_assignments');
    const revocation = {
      id: randomUUID(),
      reason_reference: 'revoke-1',
      evidence_reference: 'note-2',
    };
    const restore = () => {
      whileWaiting = () => undefined;
      (w.db.access_grant_revocations.rows as unknown[]).length = 0;
    };

    whileWaiting = () => withdraw(SECOND);
    await post(ISSUE, body, body.id).expect(403);
    expect(assignments()).toHaveLength(0);
    restore();
    await post(ISSUE, body, body.id).expect(201);
    withdraw(SECOND);
    await post(ISSUE, body, body.id).expect(403);
    restore();

    const url = `${ISSUE}/${body.id}/revoke`;
    const revoked = () => records.rows('security_round_assignment_revocations');
    whileWaiting = () => withdraw(SECOND);
    await post(url, revocation, revocation.id).expect(403);
    expect(revoked()).toHaveLength(0);
    restore();
    await post(url, revocation, revocation.id).expect(200);
    withdraw(SECOND);
    await post(url, revocation, revocation.id).expect(403);
    expect(revoked()).toHaveLength(1);
  });

  it('gives the lists to the named approver only', async () => {
    caller = PERSON;
    await http().get(`${ISSUE}/rounds`).expect(403);
    await http().get(`${ISSUE}/officers`).expect(403);
  });
});
