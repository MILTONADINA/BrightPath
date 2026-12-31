/** P5-42: real RolesGuard, grant-only actors, stubbed sign-in and persistence. */
import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  draftBody,
  requestKeys,
  teachingWorld,
} from './request-keys.spec-helper';
import request from 'supertest';
import { approverOperation } from '../../approver-grants/approver-families';
import {
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../approver-grants/approver-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PurposeElevationInterceptor } from '../../auth/web-credentials/purpose-elevation.interceptor';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import { memoryTable, type Row } from '../lms-lifecycle.spec-helper';
import { LmsGovernedRecordsModule } from './lms-governed-records.module';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

const session = { user: {} as Row };
let app: INestApplication;
let w: ReturnType<typeof teachingWorld>;
let proof: Date | null;
const keys = new Map<string, Row>();
let projections: ReturnType<typeof memoryTable>;

beforeEach(async () => {
  w = teachingWorld();
  keys.clear();
  proof = new Date();
  projections = memoryTable();
  Object.assign(w.db, {
    session_reauth_proofs: {
      findFirst: () =>
        Promise.resolve(proof && { authenticated_at: proof, method: 'totp' }),
    },
    idempotency_keys: requestKeys(keys),
    lms_governed_records: memoryTable(),
    lms_governed_record_items: memoryTable(),
    lms_offline_quiz_proofs: projections,
    schools: memoryTable([{ tenant_id: TENANT, organization_id: SCHOOL }]),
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
    imports: [LmsGovernedRecordsModule],
  })
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue(signIn)
    .compile();
  app = module.createNestApplication();
  app.useGlobalInterceptors(
    new PurposeElevationInterceptor(),
    new IdempotencyInterceptor(w.prisma),
  );
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  session.user = { sub: PERSON, tenant_id: TENANT };
});
afterEach(async () => {
  await app.close();
  jest.restoreAllMocks();
});

const http = () => request(app.getHttpServer());
const base = '/lms/governed/offline-quiz-proofs';
const chain = `${base}/chains/${draftBody.profileId}:anti_replay`;

/** A colleague stores the draft the grant holder decides. */
async function draft(): Promise<string> {
  session.user = { sub: OTHER, tenant_id: TENANT };
  const answer = await http()
    .post(`${base}/drafts`)
    .send(draftBody)
    .expect(201);
  session.user = { sub: PERSON, tenant_id: TENANT };
  return String(answer.body.id);
}
const publish = (id: string, schoolId = SCHOOL) =>
  http()
    .post(`${base}/drafts/${id}/publication`)
    .set('Idempotency-Key', 'idem-0001')
    .send({ schoolId, intentId: 'publish-1' });
const reads = (id: string) => [
  `${base}/drafts/${id}`,
  `${chain}/current`,
  `${chain}/versions`,
  `${chain}/versions/1`,
];

it('admits the stored grant holder: publishes, then reads every reader', async () => {
  const id = await draft();
  await publish(id).expect(201);
  for (const path of reads(id))
    await http().get(path).query({ schoolId: SCHOOL }).expect(200);
});

it('refuses publication and every read without the named grant', async () => {
  const id = await draft();
  const rows = w.db.access_grants.rows;
  const own = approverOperation('lms.offline_quiz_proofs');
  rows.splice(
    0,
    rows.length,
    ...rows.filter((r) => !(r.operations as string[]).includes(own)),
  );
  const answer = await publish(id);
  expect([403, 404]).toContain(answer.status);
  for (const path of reads(id)) {
    const read = await http().get(path).query({ schoolId: SCHOOL });
    expect([403, 404]).toContain(read.status);
  }
});

it.each([
  ['a sibling school', SIBLING, { sub: PERSON, tenant_id: TENANT }],
  ['another tenant', SCHOOL, { sub: PERSON, tenant_id: FOREIGN }],
  [
    'a support session',
    SCHOOL,
    { sub: PERSON, tenant_id: TENANT, actorSub: OTHER },
  ],
])('refuses %s on draft, publish and read', async (_name, schoolId, user) => {
  const id = await draft();
  session.user = user;
  const attempts = [
    () =>
      http()
        .post(`${base}/drafts`)
        .send({ ...draftBody, schoolId, intentId: 'draft-2' }),
    () => publish(id, schoolId),
    ...reads(id).map((path) => () => http().get(path).query({ schoolId })),
  ];
  for (const attempt of attempts) {
    const answer = await attempt();
    expect([403, 404]).toContain(answer.status);
  }
  expect(projections.rows).toHaveLength(0);
});

it('refuses publication and every read once the nomination is revoked', async () => {
  const id = await draft();
  const own = approverOperation('lms.offline_quiz_proofs');
  const nomination = w.db.access_grants.rows.find((r) =>
    (r.operations as string[]).includes(own),
  ) as Row;
  // The grant row stays: only the revocation fact ends it.
  w.db.access_grant_revocations.rows.push({
    tenant_id: TENANT,
    organization_id: SCHOOL,
    grant_id: nomination.id,
  });
  expect([403, 404]).toContain((await publish(id)).status);
  for (const path of reads(id)) {
    const read = await http().get(path).query({ schoolId: SCHOOL });
    expect([403, 404]).toContain(read.status);
  }
  expect(projections.rows).toHaveLength(0);
});

it('nobody publishes their own draft, named or not', async () => {
  const answer = await http()
    .post(`${base}/drafts`)
    .send(draftBody)
    .expect(201);
  session.user.sessionId = 'session-2';
  const own = await publish(String(answer.body.id)).expect(403);
  expect(own.body.code).toBe('LMS.GOVERNED.SELF_APPROVAL_DENIED');
  expect(keys.size).toBe(0);
  expect(projections.rows).toHaveLength(0);
});

it('checks the drafting grant again before replay', async () => {
  const send = () =>
    http()
      .post(`${base}/drafts`)
      .set('Idempotency-Key', 'idem-0002')
      .send(draftBody);
  await send().expect(201);
  w.db.access_grants.rows.splice(0);
  await send().expect(403);
});

it('refuses a teacher label without a stored teaching grant', async () => {
  w.db.access_grants.rows.splice(0);
  w.db.user_roles.rows.push({
    user_id: PERSON,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    role: 'teacher',
  });
  const answer = await http().post(`${base}/drafts`).send(draftBody);
  expect(answer.status).toBe(403);
  expect(answer.body.code).toBe('LMS.GOVERNED.DRAFTER_NOT_AUTHORISED');
});

it('keeps a person with the grant and no stored staff role grant out', async () => {
  const id = await draft();
  const rows = w.db.access_grants.rows;
  rows.splice(0, rows.length, ...rows.filter((r) => r.role === null));
  const answer = await publish(id);
  expect([403, 404]).toContain(answer.status);
  expect(projections.rows).toHaveLength(0);
});

it('refuses an older draft even when its publication base is still current', async () => {
  const id = await draft();
  session.user = { sub: OTHER, tenant_id: TENANT };
  await http()
    .post(`${base}/drafts`)
    .send({ ...draftBody, intentId: 'draft-2', reason: 'Correction' })
    .expect(201);
  session.user = { sub: PERSON, tenant_id: TENANT };
  await publish(id).expect(409);
  expect(keys.size).toBe(0);
  expect(projections.rows).toHaveLength(0);
});

it('AC2a lists only pending drafts for this school and nomination', async () => {
  const id = await draft();
  const queue = (schoolId = SCHOOL) =>
    http().get(`${base}/pending`).query({ schoolId, limit: 10 });
  const page = await queue().expect(200);
  expect(page.body.items).toEqual([
    expect.objectContaining({ id, reason: draftBody.reason }),
  ]);
  await queue(SIBLING).expect(404);
  session.user = { sub: PERSON, tenant_id: FOREIGN };
  await queue().expect(404);
  session.user = { sub: PERSON, tenant_id: TENANT, actorSub: OTHER };
  await queue().expect(403);
  session.user = { sub: PERSON, tenant_id: TENANT };
  await publish(id).expect(201);
  expect((await queue().expect(200)).body.items).toEqual([]);
  w.db.access_grants.rows.splice(0);
  await queue().expect(404);
});

it('AC1 refuses missing and expired proofs before reservation; one effect after retry', async () => {
  const id = await draft();
  for (proof of [null, new Date(0)]) {
    await publish(id).expect(403);
    expect(keys.size).toBe(0);
  }
  proof = new Date();
  await publish(id).expect(201);
  await publish(id).expect(201);
  expect(keys.size).toBe(1);
  expect(projections.rows).toHaveLength(1);
  proof = null;
  await publish(id).expect(403);
});

it('AC1 no reservation before grant; revoke either grant to deny cached publication', async () => {
  const id = await draft();
  const rows = w.db.access_grants.rows;
  const own = rows.filter((r) => r.principal_id === PERSON);
  const original = rows.splice(0);
  await publish(id).expect(404);
  expect(keys.size).toBe(0);
  rows.push(...original);
  await publish(id).expect(201);
  for (const grant of own) {
    w.db.access_grant_revocations.rows.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grant_id: grant.id,
    });
    expect([403, 404]).toContain((await publish(id)).status);
    w.db.access_grant_revocations.rows.pop();
  }
  expect(projections.rows).toHaveLength(1);
});
