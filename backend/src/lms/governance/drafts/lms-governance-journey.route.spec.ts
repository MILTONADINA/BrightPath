/**
 * Feature 66 FR-009.d (P5-42): the whole approval journey over the real routes,
 * guards, source and admission. Only the sign-in and the database are stubs.
 */
import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { writeAuditWithFact } from '../../../audit/integrity/audit-legacy-with-fact.helper';
import { approverOperation } from '../../../approver-grants/approver-families';
import {
  ADMIN,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  at,
  world,
} from '../../../approver-grants/approver-grants.spec-helper';
import { SupabaseGuard } from '../../../auth/supabase.guard';
import { IdempotencyInterceptor } from '../../../common/interceptors/idempotency.interceptor';
import { BrightPathValidationPipe } from '../../../common/validation/brightpath-validation.pipe';
import { PrismaModule } from '../../../prisma/prisma.module';
import { PrismaService } from '../../../prisma/prisma.service';
import { requestKeys } from '../../governed-records/request-keys.spec-helper';
import { LmsCapabilityGuard } from '../../lms-capability.guard';
import { memoryTable, type Row } from '../../lms-lifecycle.spec-helper';
import { LmsMaterialContentController } from '../../lms-material-content.controller';
import { LmsMaterialContentService } from '../../lms-material-content.service';
import { LmsMaterialDraftService } from '../../lms-material-draft.service';
import {
  LMS_GOVERNANCE_ADMISSION,
  LMS_GOVERNANCE_SOURCE,
} from '../lms-governance.contract';
import { LmsGovernanceModule } from '../lms-governance.module';
import {
  LmsDraftSource,
  LmsNominationAdmission,
} from './lms-governance-bindings';

jest.mock('../../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

const LEARNER = '30000000-0000-4000-8000-000000000009';
const CLASS = '60000000-0000-4000-8000-000000000001';
const MATERIAL = '50000000-0000-4000-8000-000000000001';
const TEACHER = OTHER;
const APPROVER = PERSON;
const LINK = 'https://library.example.org/biology/cells';

const session = { user: {} as Row };
const factor = { fresh: true };
let app: INestApplication;
let w: ReturnType<typeof world>;

beforeEach(async () => {
  w = world();
  factor.fresh = true;
  for (const row of w.db.organizations.rows) row.archived_at = null;
  for (const row of w.db.profiles.rows) row.archived_at = null;
  w.db.profiles.rows.push({
    id: LEARNER,
    tenant_id: TENANT,
    status: 'active',
    archived_at: null,
  });
  // Staff hold stored grants only; the learner holds the student role row.
  w.db.user_roles.rows.splice(0, w.db.user_roles.rows.length, {
    id: randomUUID(),
    user_id: LEARNER,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    role: 'student',
  });
  for (const principal_id of [TEACHER, APPROVER])
    w.seed({
      role: 'teacher',
      principal_id,
      operations: ['BP-TEACHING-001'],
      effective_to: null,
    });
  w.nominated({
    operations: [approverOperation('lms.external_resources')],
    effective_to: null,
  });
  const clock = w.db.$queryRaw.getMockImplementation()!;
  w.db.$queryRaw.mockImplementation((query?: { text: string }) =>
    query?.text?.includes('auth_mfa_elevations')
      ? Promise.resolve(
          factor.fresh
            ? [
                {
                  factor_id: 'factor-1',
                  elevated_at: new Date(),
                  principal_epoch: 1,
                },
              ]
            : [],
        )
      : clock(query),
  );
  Object.assign(w.db, {
    idempotency_keys: requestKeys(new Map()),
    schools: memoryTable([{ tenant_id: TENANT, organization_id: SCHOOL }]),
    lms_governance_versions: memoryTable(),
    lms_governance_resource_entries: memoryTable(),
    lms_governance_capability_entries: memoryTable(),
    lms_governance_transfer_limit_entries: memoryTable(),
    lms_governance_drafts: memoryTable(),
    lms_governance_draft_entries: memoryTable(),
    lms_governance_draft_returns: memoryTable(),
    lms_external_resource_registry: memoryTable(),
    lms_material_guardian_grants: memoryTable(),
    lms_capability_profile: memoryTable([
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        capability: 'materials',
        enabled: true,
        outcome_id: 'outcome-1',
      },
    ]),
    students: memoryTable([
      {
        id: 'student-1',
        profile_id: LEARNER,
        tenant_id: TENANT,
        deleted_at: null,
      },
    ]),
    student_enrollments: memoryTable([
      {
        tenant_id: TENANT,
        student_id: 'student-1',
        status: 'active',
        deleted_at: null,
        class_sections: { class_id: CLASS },
      },
    ]),
    student_course_enrollments: memoryTable(),
    course_materials: {
      // The audience filter is an OR; this double applies it by class.
      findFirst: jest.fn(
        ({
          where,
        }: {
          where: { id: string; tenant_id: string; AND: Row[] };
        }) => {
          const classes = JSON.stringify(where.AND);
          const found =
            where.id === MATERIAL &&
            where.tenant_id === TENANT &&
            classes.includes(CLASS);
          return Promise.resolve(
            found
              ? {
                  id: MATERIAL,
                  tenant_id: TENANT,
                  organization_id: SCHOOL,
                  title: 'Cells',
                  description: null,
                  category: 'link',
                  material_type: 'link',
                  publication_state: 'published',
                  external_url: LINK,
                }
              : null,
          );
        },
      ),
    },
  });
  // What the real RolesGuard reads to build the request's authority.
  Object.assign(w.db.profiles, {
    findUnique: w.db.profiles.findFirst,
  });
  const none = () => Promise.resolve(null);
  Object.assign(w.db, {
    tenants: {
      findUnique: () => Promise.resolve({ status: 'active', is_active: true }),
    },
    tenant_security_settings: { findUnique: none },
    public_users: {
      findFirst: () =>
        Promise.resolve({ id: LEARNER, tenant_id: TENANT, status: 'active' }),
    },
    user_sessions: { findFirst: none, findMany: () => Promise.resolve([]) },
    platform_operator_grants: {
      findFirst: none,
      findMany: () => Promise.resolve([]),
    },
  });
  const signIn: CanActivate = {
    canActivate: (context: ExecutionContext) => {
      context.switchToHttp().getRequest<Row>().user = {
        sessionId: 'session-1',
        ...session.user,
      };
      return true;
    },
  };
  const module = await Test.createTestingModule({
    imports: [PrismaModule, LmsGovernanceModule],
    controllers: [LmsMaterialContentController],
    providers: [
      LmsMaterialContentService,
      { provide: LmsMaterialDraftService, useValue: {} },
      LmsCapabilityGuard,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue(signIn)
    .compile();
  app = module.createNestApplication();
  app.useGlobalInterceptors(new IdempotencyInterceptor(w.prisma));
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});
afterEach(async () => {
  await app.close();
  jest.restoreAllMocks();
});

const http = () => request(app.getHttpServer());
const base = '/lms/governance/lms_external_resource_registry';
const as = (sub: string, tenant_id = TENANT, more: Row = {}) => {
  session.user = { sub, tenant_id, ...more };
};
const entry = {
  host: 'library.example.org',
  path_prefix: '/biology',
  allow_subdomains: false,
  redirect_policy: 'none',
  tracking_params_allowed: false,
  age_safety_status: 'approved',
  accessibility_status: 'approved',
  link_status: 'available',
  link_checked_at: '2026-12-01T00:00:00Z',
  alternative_url: null,
};
const body = (over: Row = {}) => ({
  schoolId: SCHOOL,
  intentId: randomUUID(),
  baseVersion: 0,
  state: 'published',
  reason: 'Biology reading list',
  effectiveTo: at(300).toISOString(),
  entries: [entry],
  ...over,
});
const draft = async (over: Row = {}) => {
  as(TEACHER);
  const answer = await http().post(`${base}/drafts`).send(body(over));
  expect([answer.status, answer.body]).toEqual([
    201,
    expect.objectContaining({ status: 'waiting' }),
  ]);
  return String(answer.body.id);
};
const approve = (sourceRef: string, over: Row = {}) =>
  http()
    .post(`${base}/versions`)
    .send({
      schoolId: SCHOOL,
      intentId: randomUUID(),
      baseVersion: 0,
      sourceRef,
      reason: 'Reviewed the list',
      ...over,
    });
const sendBack = (id: string, over: Row = {}) =>
  http()
    .post(`${base}/drafts/${id}/return`)
    .send({
      schoolId: SCHOOL,
      intentId: randomUUID(),
      reason: 'Name the exact section',
      ...over,
    });
const list = (view: string, schoolId = SCHOOL) =>
  http().get(`${base}/drafts`).query({ view, schoolId });
const learner = async () => {
  as(LEARNER);
  const answer = await http().get(`/lms/materials/${MATERIAL}/content`);
  expect([answer.status, answer.body]).toEqual([200, expect.anything()]);
  return answer.body.external_resource_state as string;
};
const versions = () =>
  (w.db as unknown as Record<string, { rows: Row[] }>).lms_governance_versions
    .rows;

it('AC2 the module resolves the real admission and source', async () => {
  expect(app.get(LMS_GOVERNANCE_ADMISSION, { strict: false })).toBeInstanceOf(
    LmsNominationAdmission,
  );
  expect(app.get(LMS_GOVERNANCE_SOURCE, { strict: false })).toBeInstanceOf(
    LmsDraftSource,
  );
});

it('AC1 draft, send back, new draft, approval, the learner reads it', async () => {
  const first = await draft();
  expect(await learner()).not.toBe('available');
  as(APPROVER);
  expect((await list('waiting').expect(200)).body.items).toMatchObject([
    { id: first, entries: [{ host: entry.host }], currentEntries: [] },
  ]);
  await sendBack(first).expect(201);
  expect((await list('waiting').expect(200)).body.items).toEqual([]);
  await approve(first).expect(409);
  as(TEACHER);
  expect((await list('mine').expect(200)).body.items).toMatchObject([
    { id: first, status: 'returned', returnReason: 'Name the exact section' },
  ]);
  const second = await draft();
  as(APPROVER);
  await approve(second).expect(201);
  expect(await learner()).toBe('available');
  expect(versions()).toHaveLength(1);

  // A draft that withdraws the list, approved: gone at the next read.
  const gone = await draft({ baseVersion: 1, state: 'withdrawn', entries: [] });
  as(APPROVER);
  await approve(gone, { baseVersion: 1 }).expect(201);
  expect(await learner()).not.toBe('available');

  // After the nomination ends the approver sees nothing.
  w.db.access_grants.rows.splice(
    0,
    w.db.access_grants.rows.length,
    ...w.db.access_grants.rows.filter((row) => row.role !== null),
  );
  as(APPROVER);
  await list('waiting').expect(404);
  await http().get(`${base}/current`).query({ schoolId: SCHOOL }).expect(404);
});

it('refuses approval and return without a fresh second factor', async () => {
  const id = await draft();
  factor.fresh = false;
  as(APPROVER);
  for (const act of [() => approve(id), () => sendBack(id)]) {
    const answer = await act().expect(403);
    expect(JSON.stringify(answer.body)).toContain('SECURITY.STEP_UP.REQUIRED');
  }
  expect(versions()).toHaveLength(0);
});

it('reads the second factor again after the lock', async () => {
  const id = await draft();
  as(APPROVER);
  w.db.$executeRaw.mockImplementationOnce(() => {
    factor.fresh = false;
    return Promise.resolve(1);
  });
  await approve(id).expect(403);
  expect(versions()).toHaveLength(0);
});

it('refuses the author, even as the named approver, in both acts', async () => {
  w.nominated({
    principal_id: TEACHER,
    operations: [approverOperation('lms.external_resources')],
    effective_to: null,
  });
  const id = await draft();
  await approve(id).expect(409);
  await sendBack(id).expect(403);
  expect(versions()).toHaveLength(0);
});

it('publishes only the newest draft, and only against the version read', async () => {
  const older = await draft();
  const newer = await draft({ reason: 'Second list' });
  as(APPROVER);
  await approve(older).expect(409);
  await approve(newer, { baseVersion: 1 }).expect(409);
  await approve(newer).expect(201);
});

const acts = (id: string) => [
  () => approve(id),
  () => sendBack(id),
  () => list('waiting'),
  () => list('mine'),
  () => http().post(`${base}/drafts`).send(body()),
];

it.each<[string, () => void]>([
  ['no grant', () => as(ADMIN)],
  [
    'a role label only',
    () => {
      w.db.user_roles.rows.push({
        id: randomUUID(),
        user_id: LEARNER,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        role: 'principal',
      });
      as(LEARNER);
    },
  ],
  ['another tenant', () => as(APPROVER, FOREIGN)],
  ['a support session', () => as(APPROVER, TENANT, { actorSub: ADMIN })],
])('refuses %s on draft, return, publish and both lists', async (_, enter) => {
  const id = await draft();
  enter();
  for (const act of acts(id))
    expect([403, 404]).toContain((await act()).status);
  expect(versions()).toHaveLength(0);
});

it('refuses another school on draft, return, publish and both lists', async () => {
  const id = await draft();
  const there = { schoolId: SIBLING };
  for (const person of [TEACHER, APPROVER]) {
    as(person);
    for (const act of [
      () => approve(id, there),
      () => sendBack(id, there),
      () => list('waiting', SIBLING),
      () => list('mine', SIBLING),
      () => http().post(`${base}/drafts`).send(body(there)),
    ])
      expect([403, 404]).toContain((await act()).status);
  }
  expect(versions()).toHaveLength(0);
});

it('keeps the return reason out of every audit row', async () => {
  const audit = jest.mocked(writeAuditWithFact);
  audit.mockClear();
  const id = await draft({ reason: 'Draft reason text' });
  as(APPROVER);
  await sendBack(id, { reason: 'Private return reason' }).expect(201);
  expect(audit).toHaveBeenCalled();
  const written = JSON.stringify(audit.mock.calls.map((call) => call[1]));
  expect(written).not.toContain('Private return reason');
  expect(written).not.toContain('Draft reason text');
});

it('binds one intent to one content, and replays only with live authority', async () => {
  const intentId = randomUUID();
  const id = await draft({ intentId });
  await http()
    .post(`${base}/drafts`)
    .send(body({ intentId, reason: 'Other content' }))
    .expect(409);
  as(APPROVER);
  const key = { intentId: randomUUID() };
  await approve(id, key).set('Idempotency-Key', 'publish-1').expect(201);
  factor.fresh = false;
  await approve(id, key).set('Idempotency-Key', 'publish-1').expect(403);
});

it('frees the request key after a refusal before any write', async () => {
  const id = await draft();
  factor.fresh = false;
  as(APPROVER);
  const key = { intentId: randomUUID() };
  await approve(id, key).set('Idempotency-Key', 'publish-2').expect(403);
  factor.fresh = true;
  await approve(id, key).set('Idempotency-Key', 'publish-2').expect(201);
});

it.each<[string, (id: string) => request.Test, string]>([
  ['approval', (id) => approve(id), APPROVER],
  ['return', (id) => sendBack(id), APPROVER],
  ['draft', () => http().post(`${base}/drafts`).send(body()), TEACHER],
])('reads the live grant again after the lock: %s', async (_, act, person) => {
  const id = await draft();
  as(person);
  w.db.$executeRaw.mockImplementationOnce(() => {
    for (const row of w.db.access_grants.rows)
      if (row.principal_id === person) row.status = 'REVOKED';
    return Promise.resolve(1);
  });
  const answer = await act(id);
  expect([403, 404, 409]).toContain(answer.status);
  expect(versions()).toHaveLength(0);
  as(TEACHER);
});
