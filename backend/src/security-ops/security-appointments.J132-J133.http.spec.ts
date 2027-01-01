/**
 * Feature 33 FR-016/FR-017/FR-018/FR-024 over HTTP: the security appointment is
 * the school's named-approver nomination, made on the product's own route. The
 * real guards and module bindings run; only the session and the database are
 * stood in for. No `user_roles` row exists: every holder is a stored grant.
 */
import { randomUUID } from 'node:crypto';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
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
import { ELEVATION_ROW, isElevationRead } from './security-step-up.spec-helper';

const SECOND = '30000000-0000-4000-8000-0000000000a3';
const SIBLING_ADMIN = '30000000-0000-4000-8000-0000000000a1';
const SIBLING_APPOINTEE = '30000000-0000-4000-8000-0000000000a2';
const SESSION = 'session-fresh';
const SAFETY_FAMILY = 'security.facility_safety';
const TYPE_FAMILY = 'security.work_order_types';
const ORDER = '50000000-0000-4000-8000-000000000001';
const INCIDENT = '50000000-0000-4000-8000-0000000000b1';
const TYPES = '/security-ops/work-order-types';
const SAFETY = `/security-ops/work-orders/${ORDER}/safety-decisions`;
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
]);

let app: INestApplication;
let w: ReturnType<typeof world>;
let records: GovernedFakeDb;
let caller: string;
let session: Record<string, unknown>;
let elevated: boolean;
let factorProven: boolean;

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

function order(overrides: Record<string, unknown> = {}) {
  records.rows('facility_work_orders').push({
    id: ORDER,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    created_by: ADMIN,
    assignee_id: null,
    completed_by: null,
    linked_security_incident_id: null,
    ...overrides,
  });
}

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

beforeEach(async () => {
  w = world();
  records = new GovernedFakeDb();
  session = {};
  elevated = true;
  factorProven = false;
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
            ? Promise.resolve(elevated ? [ELEVATION_ROW()] : [])
            : ((
                Reflect.get(target, property) as
                  ((...a: unknown[]) => unknown) | undefined
              )?.(query, ...rest) ?? Promise.resolve([]));
      if (SECURITY_TABLES.has(property))
        return Reflect.get(records.client, property) as unknown;
      if (property === '$transaction')
        return (work: (tx: unknown) => unknown) =>
          Promise.resolve(work(prisma));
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

function decide(
  by: string,
  decision: 'site_safe' | 'not_safe',
  supersedes?: string,
) {
  caller = by;
  return http()
    .post(SAFETY)
    .send({ id: randomUUID(), decision, supersedes_id: supersedes });
}

const decisions = () => records.rows('facility_work_order_safety_decisions');
const codeOf = (body: unknown) =>
  (body as { error: { code: string } }).error.code;
const later = () => new Promise((done) => setTimeout(done, 5));
const idOf = (body: unknown) =>
  (body as { decision: { id: string } }).decision.id;

describe('J133 a safety decision by the school-named appointee', () => {
  it('admits the appointee and stores the nomination as its authority', async () => {
    order();
    const nomination = await name(SAFETY_FAMILY, PERSON);
    await decide(PERSON, 'not_safe').expect(201);
    expect(decisions()).toEqual([
      expect.objectContaining({
        decided_by: PERSON,
        organization_id: SCHOOL,
        authority_reference: `access_grant:${nomination}`,
      }),
    ]);
    expect(w.db.user_roles.rows).toEqual([]);
  });

  it('refuses while the school has named nobody', async () => {
    order();
    const refused = await decide(PERSON, 'not_safe').expect(403);
    expect(codeOf(refused.body)).toBe('SECURITY_LIFECYCLE_APPOINTEE_NOT_NAMED');
    expect(decisions()).toEqual([]);
  });

  it('refuses a person who is not the appointee, and another school’s', async () => {
    order();
    await name(SAFETY_FAMILY, PERSON);
    await name(SAFETY_FAMILY, SIBLING_APPOINTEE, SIBLING_ADMIN, SIBLING);
    await decide(OTHER, 'not_safe').expect(403);
    await decide(SIBLING_APPOINTEE, 'not_safe').expect(404);
    expect(decisions()).toEqual([]);
  });

  it('refuses a support session over the appointee', async () => {
    order();
    await name(SAFETY_FAMILY, PERSON);
    session = {
      actorSub: ADMIN,
      impersonationSessionId: '60000000-0000-4000-8000-000000000001',
    };
    await decide(PERSON, 'not_safe').expect(403);
    expect(decisions()).toEqual([]);
  });

  it.each([
    ['raised the work order', { created_by: PERSON }],
    ['is assigned to it', { assignee_id: PERSON }],
    ['completed it', { completed_by: PERSON }],
    ['reported its incident', { linked_security_incident_id: INCIDENT }],
  ])('refuses an appointee who %s', async (_label, overrides) => {
    order(overrides);
    records.rows('security_incidents').push({
      id: INCIDENT,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      reported_by: PERSON,
    });
    await name(SAFETY_FAMILY, PERSON);
    const refused = await decide(PERSON, 'not_safe').expect(403);
    expect(codeOf(refused.body)).toBe('SECURITY_LIFECYCLE_SELF_DECISION');
    expect(decisions()).toEqual([]);
  });

  it('stops use on one act and releases only on a second appointee’s', async () => {
    order();
    await name(SAFETY_FAMILY, PERSON);
    await name(SAFETY_FAMILY, SECOND);
    const stop = await decide(PERSON, 'not_safe').expect(201);
    await later();
    const refused = await decide(PERSON, 'site_safe', idOf(stop.body)).expect(
      403,
    );
    expect(codeOf(refused.body)).toBe(
      'SECURITY_LIFECYCLE_SECOND_PERSON_REQUIRED',
    );
    expect(decisions()).toHaveLength(1);
    await decide(SECOND, 'site_safe', idOf(stop.body)).expect(201);
    expect(decisions()).toHaveLength(2);
  });

  it('keeps a stopper out of the release after another re-states the stop', async () => {
    order();
    await name(SAFETY_FAMILY, PERSON);
    await name(SAFETY_FAMILY, SECOND);
    const first = await decide(PERSON, 'not_safe').expect(201);
    await later();
    const restated = await decide(SECOND, 'not_safe', idOf(first.body)).expect(
      201,
    );
    await later();
    await decide(PERSON, 'site_safe', idOf(restated.body)).expect(403);
    await decide(SECOND, 'site_safe', idOf(restated.body)).expect(403);
    expect(decisions()).toHaveLength(2);
  });
});

const type = () => ({
  id: randomUUID(),
  expected_version: 0,
  type_code: 'electrical',
  required_evidence_kinds: ['photo'],
});

describe('J132 work-order type publication', () => {
  it('refuses a drafting-grant holder who is not appointed', async () => {
    holds(PERSON, 'facility.workorder.manage');
    caller = PERSON;
    const refused = await http().post(TYPES).send(type()).expect(403);
    expect(codeOf(refused.body)).toBe('SECURITY_LIFECYCLE_APPOINTEE_NOT_NAMED');
    expect(records.rows('facility_work_order_types')).toEqual([]);
  });

  it('refuses an appointee without a second person’s draft', async () => {
    holds(PERSON, 'facility.workorder.manage');
    await name(TYPE_FAMILY, PERSON);
    caller = PERSON;
    const refused = await http().post(TYPES).send(type()).expect(403);
    expect(codeOf(refused.body)).toBe('SECURITY_LIFECYCLE_DRAFT_REQUIRED');
    expect(records.rows('facility_work_order_types')).toEqual([]);
  });

  it('refuses an appointee without the drafting grant', async () => {
    await name(TYPE_FAMILY, PERSON);
    caller = PERSON;
    const refused = await http().post(TYPES).send(type()).expect(403);
    expect(codeOf(refused.body)).toBe('SECURITY.CAPABILITY.REQUIRED');
  });
});

const DRAFTS = `${TYPES}/drafts`;
const draftBody = (expected_version = 0, kinds = ['photo']) => ({
  intent_id: randomUUID(),
  expected_version,
  type_code: 'electrical',
  required_evidence_kinds: kinds,
});
const types = () => records.rows('facility_work_order_types');
const drafts = () => records.rows('facility_work_order_type_drafts');

async function drafted(by: string, kinds = ['photo']): Promise<string> {
  caller = by;
  const answer = await http()
    .post(DRAFTS)
    .send(draftBody(0, kinds))
    .expect(201);
  return (answer.body as { id: string }).id;
}

function publishType(by: string, draftId: string, intent = randomUUID()) {
  caller = by;
  return http()
    .post(`${DRAFTS}/${draftId}/publish`)
    .send({ intent_id: intent });
}

describe('J132 drafted by a manage holder, published by another appointee', () => {
  beforeEach(async () => {
    holds(PERSON, 'facility.workorder.manage');
    holds(SECOND, 'facility.workorder.manage');
    await name(TYPE_FAMILY, SECOND);
  });

  it('publishes the reviewed draft once and records both people', async () => {
    const id = await drafted(PERSON);
    const intent = randomUUID();
    await publishType(SECOND, id, intent).expect(201);
    const again = await publishType(SECOND, id, intent).expect(201);
    expect((again.body as { replayed: boolean }).replayed).toBe(true);
    expect(types()).toEqual([
      expect.objectContaining({
        type_code: 'electrical',
        version: 1,
        required_evidence_kinds: ['photo'],
        created_by: SECOND,
      }),
    ]);
    expect(drafts()).toEqual([expect.objectContaining({ drafted_by: PERSON })]);
    expect(w.db.user_roles.rows).toEqual([]);
  });

  it('lists the drafts of the caller’s school with their author', async () => {
    await drafted(PERSON);
    caller = SECOND;
    const page = await http().get(DRAFTS).expect(200);
    expect(page.body).toMatchObject({
      data: [{ drafted_by: PERSON, base_version: 0, revision: 1 }],
      has_more: false,
    });
  });

  it('refuses everyone who drafted or edited the type', async () => {
    await name(TYPE_FAMILY, PERSON);
    await drafted(PERSON);
    const edited = await drafted(SECOND, ['photo', 'note']);
    for (const author of [PERSON, SECOND]) {
      const refused = await publishType(author, edited).expect(403);
      expect(codeOf(refused.body)).toBe(
        'SECURITY_LIFECYCLE_SECOND_PERSON_REQUIRED',
      );
    }
    expect(types()).toEqual([]);
  });

  it('answers 409 when the draft changed after it was reviewed', async () => {
    const reviewed = await drafted(PERSON);
    await drafted(PERSON, ['note']);
    const refused = await publishType(SECOND, reviewed).expect(409);
    expect(codeOf(refused.body)).toBe('SECURITY_LIFECYCLE_STALE_OR_REUSED');
    expect(types()).toEqual([]);
  });

  it('asks for a fresh step-up before anything is written', async () => {
    const id = await drafted(PERSON);
    const intent = randomUUID();
    elevated = false;
    const refused = await publishType(SECOND, id, intent).expect(403);
    expect(codeOf(refused.body)).toBe('SECURITY.STEP_UP.REQUIRED');
    expect(types()).toEqual([]);
    elevated = true;
    await publishType(SECOND, id, intent).expect(201);
    expect(types()).toHaveLength(1);
  });

  it('refuses no grant, another school and a support session', async () => {
    const id = await drafted(PERSON);
    await name(TYPE_FAMILY, OTHER);
    await publishType(OTHER, id).expect(403);
    caller = OTHER;
    await http().post(DRAFTS).send(draftBody()).expect(403);
    await http().get(DRAFTS).expect(403);
    holds(SIBLING_APPOINTEE, 'facility.workorder.manage', SIBLING);
    await name(TYPE_FAMILY, SIBLING_APPOINTEE, SIBLING_ADMIN, SIBLING);
    await publishType(SIBLING_APPOINTEE, id).expect(404);
    const theirs = await http().get(DRAFTS).expect(200);
    expect((theirs.body as { data: unknown[] }).data).toEqual([]);
    session = {
      actorSub: ADMIN,
      impersonationSessionId: '60000000-0000-4000-8000-000000000001',
    };
    await publishType(SECOND, id).expect(403);
    caller = PERSON;
    await http().post(DRAFTS).send(draftBody()).expect(403);
    expect(types()).toEqual([]);
  });
});

describe('J133 the whole way behind a published type', () => {
  it('drafts, publishes, raises an order, stops use and releases it', async () => {
    holds(PERSON, 'facility.workorder.manage');
    holds(SECOND, 'facility.workorder.manage');
    await name(TYPE_FAMILY, SECOND);
    await name(SAFETY_FAMILY, SECOND);
    await name(SAFETY_FAMILY, OTHER);
    await publishType(SECOND, await drafted(PERSON)).expect(201);
    caller = PERSON;
    const raised = await http()
      .post('/security-ops/work-orders')
      .send({
        id: ORDER,
        type_code: 'electrical',
        title: 'Exposed wiring',
        location_label: 'Block A',
      })
      .expect(201);
    expect(raised.body).toBeDefined();
    const stop = await decide(SECOND, 'not_safe').expect(201);
    await later();
    await decide(OTHER, 'site_safe', idOf(stop.body)).expect(201);
    expect(decisions()).toHaveLength(2);
    expect(w.db.user_roles.rows).toEqual([]);
  });
});

const ENTRY = '/security-ops/entry-procedures';
const RETENTION = '/security-ops/retention-policies';
const procedure = () => ({
  intent_id: randomUUID(),
  reason: 'gate review',
  required_fields: ['phone'],
  retention_class: 'visitor-standard',
  day_boundary_minutes: 0,
});
const policy = (record_kind = 'visitor_entry') => ({
  intent_id: randomUUID(),
  reason: 'counsel advice',
  record_kind,
  retention_class: 'class-a',
  period_days: 7,
});
const retentionKind = () => policy().record_kind;
const publication = () => ({ intent_id: randomUUID(), reason: 'approved' });

describe.each([
  ['J129 entry procedure', ENTRY, 'security.entry_procedures', procedure],
  ['J131 retention policy', RETENTION, 'security.retention_policy', policy],
])(
  '%s drafted and published by stored grants',
  (_label, base, family, body) => {
    it('admits a grant holder’s draft and another appointee’s publication', async () => {
      holds(PERSON, 'security.visitor.record');
      await name(family, SECOND);
      caller = PERSON;
      const drafted = await http()
        .post(`${base}/drafts`)
        .send(body())
        .expect(201);
      const publish = `${base}/drafts/${(drafted.body as { id: string }).id}/publish`;
      await http().post(publish).send(publication()).expect(403);
      caller = SECOND;
      await http().post(publish).send(publication()).expect(201);
      expect(w.db.user_roles.rows).toEqual([]);
    });

    const reads = () => {
      const kind = base === RETENTION ? retentionKind() : null;
      return [
        `${base}/drafts`,
        kind ? `${base}/versions?record_kind=${kind}` : `${base}/versions`,
        kind
          ? `${base}/in-force?record_kind=${kind}&retention_class=class-a`
          : `${base}/in-force`,
      ];
    };

    it('admits the reads of a grant holder and of the named publisher', async () => {
      holds(PERSON, 'security.visitor.record');
      await name(family, SECOND);
      for (const who of [PERSON, SECOND]) {
        caller = who;
        for (const url of reads()) await http().get(url).expect(200);
      }
    });

    it('refuses the reads with no grant, at another school, or in a support session', async () => {
      caller = PERSON;
      for (const url of reads()) await http().get(url).expect(403);
      holds(PERSON, 'security.visitor.record', SIBLING);
      for (const url of reads()) await http().get(url).expect(403);
      holds(OTHER, 'security.visitor.record');
      caller = OTHER;
      session = {
        actorSub: ADMIN,
        impersonationSessionId: '60000000-0000-4000-8000-000000000001',
      };
      for (const url of reads()) await http().get(url).expect(403);
    });

    it('refuses a draft with no grant, a grant at another school, or in a support session', async () => {
      caller = PERSON;
      await http().post(`${base}/drafts`).send(body()).expect(403);
      holds(PERSON, 'security.visitor.record', SIBLING);
      await http().post(`${base}/drafts`).send(body()).expect(403);
      holds(OTHER, 'security.visitor.record');
      caller = OTHER;
      session = {
        actorSub: ADMIN,
        impersonationSessionId: '60000000-0000-4000-8000-000000000001',
      };
      await http().post(`${base}/drafts`).send(body()).expect(403);
    });
  },
);

describe('J131 incident-evidence drafts take the session’s proven factor', () => {
  const draftIncident = () =>
    http().post(`${RETENTION}/drafts`).send(policy('incident_evidence'));
  const incidentDrafts = () => records.rows('security_retention_policy_drafts');

  it('asks a holder without the factor to step up and writes nothing', async () => {
    holds(PERSON, 'security.incident.review');
    caller = PERSON;
    elevated = false;
    const refused = await draftIncident().expect(403);
    expect(codeOf(refused.body)).toBe('SECURITY.STEP_UP.REQUIRED');
    expect(incidentDrafts()).toEqual([]);
  });

  it('admits the same holder once the factor is proven', async () => {
    holds(PERSON, 'security.incident.review');
    caller = PERSON;
    factorProven = true;
    await draftIncident().expect(201);
    expect(incidentDrafts()).toHaveLength(1);
  });

  it('never steps up a person with no grant, or one held elsewhere', async () => {
    caller = PERSON;
    for (const grantElsewhere of [false, true]) {
      if (grantElsewhere) holds(PERSON, 'security.incident.review', SIBLING);
      const refused = await draftIncident().expect(403);
      expect(codeOf(refused.body)).toBe('SECURITY.CAPABILITY.REQUIRED');
    }
    expect(incidentDrafts()).toEqual([]);
  });
});
