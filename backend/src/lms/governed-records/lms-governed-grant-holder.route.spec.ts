/**
 * P5-42 F1: the governed-record routes over the real RolesGuard. Only the
 * sign-in is stubbed. The publisher and reader holds stored grants and no role
 * label. The drafter is a ROLE-LABEL case: drafting asks for current staff
 * authority, which this module still reads from role rows.
 */
import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { approverOperation } from '../../approver-grants/approver-families';
import {
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import { memoryTable, type Row } from '../lms-lifecycle.spec-helper';
import { LmsGovernedRecordsModule } from './lms-governed-records.module';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

const PROFILE = 'profile-1';
const session = { user: {} as Row };
let app: INestApplication;
let w: ReturnType<typeof world>;

beforeEach(async () => {
  w = world();
  for (const row of w.db.organizations.rows) row.archived_at = null;
  for (const row of w.db.profiles.rows) row.archived_at = null;
  const labels = w.db.user_roles.rows;
  // The holder has no role row; the colleague's row is a teacher label.
  labels.splice(
    0,
    labels.length,
    ...labels
      .filter((r) => r.user_id !== PERSON)
      .map((r) => ({ ...r, role: 'teacher' })),
  );
  // Their staff membership is a stored role grant, as hiring writes it.
  w.seed({
    role: 'teacher',
    principal_id: PERSON,
    operations: ['BP-TEACHING-001'],
    effective_to: null,
  });
  w.nominated({
    operations: [approverOperation('lms.offline_quiz_proofs')],
    effective_to: null,
  });
  Object.assign(w.db, {
    lms_governed_records: memoryTable(),
    lms_governed_record_items: memoryTable(),
    lms_offline_quiz_proofs: memoryTable(),
    schools: memoryTable([{ tenant_id: TENANT, organization_id: SCHOOL }]),
  });
  const signIn: CanActivate = {
    canActivate: (context: ExecutionContext) => {
      context.switchToHttp().getRequest<Row>().user = { ...session.user };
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
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  session.user = { sub: PERSON, tenant_id: TENANT };
});
afterEach(async () => {
  await app.close();
  jest.restoreAllMocks();
});

const draftBody = {
  schoolId: SCHOOL,
  intentId: 'draft-1',
  baseVersion: 0,
  reason: 'School review',
  evidenceRef: 'evidence-1',
  action: 'record',
  profileId: PROFILE,
  proofKind: 'anti_replay',
  receiptRef: 'receipt-1',
};
const http = () => request(app.getHttpServer());
const base = '/lms/governed/offline-quiz-proofs';
const chain = `${base}/chains/${PROFILE}:anti_replay`;

/** A role-label colleague stores the draft the grant holder decides. */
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
    .send({ schoolId, intentId: 'publish-1' });
const reads = (id: string) => [
  `${base}/drafts/${id}`,
  `${chain}/current`,
  `${chain}/versions`,
  `${chain}/versions/1`,
];
const published = () =>
  w.db as unknown as { lms_offline_quiz_proofs: { rows: Row[] } };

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
  expect(published().lms_offline_quiz_proofs.rows).toHaveLength(0);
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
  expect(published().lms_offline_quiz_proofs.rows).toHaveLength(0);
});

it('nobody publishes their own draft, named or not', async () => {
  // A ROLE-LABEL case: one person who may both draft and publish.
  w.db.user_roles.rows.push({
    id: 'label-holder',
    user_id: PERSON,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    role: 'teacher',
  });
  const answer = await http()
    .post(`${base}/drafts`)
    .send(draftBody)
    .expect(201);
  const own = await publish(String(answer.body.id)).expect(403);
  expect(own.body.code).toBe('LMS.GOVERNED.SELF_APPROVAL_DENIED');
  expect(published().lms_offline_quiz_proofs.rows).toHaveLength(0);
});

it('a grant holder without a role label cannot draft (drafting is unchanged)', async () => {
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
  expect(published().lms_offline_quiz_proofs.rows).toHaveLength(0);
});
