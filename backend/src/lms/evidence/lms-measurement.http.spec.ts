import { randomUUID } from 'node:crypto';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  grantTables,
  withPrincipalReads,
  staffGrant,
  namedGrant,
  TENANT,
  SCHOOL,
  SIBLING,
  TEACHER as PERSON,
} from '../lms-named-grant.spec-helper';
const OTHER = 'author';
const FOREIGN = 'foreign';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import { UxJourneysModule } from '../../ux-journeys/ux-journeys.module';
import { RELEASE_ADMISSION_SET } from '../../release-authority/release-admission-set.provider';
import { ReleaseAuthorityProfileReader } from '../../release-authority/release-authority-profile-read.service';
import { EMPTY_RELEASE_ADMISSION } from '../../release-authority/staging-boot-policy.loader';
import { buildProjectionAdmission } from '../../release-authority/staging-projection-admission.helper';

import { LmsEvidenceModule } from './lms-evidence.module';
import {
  MEASUREMENT_ASSIGNMENTS,
  type MeasurementAssignment,
} from './lms-measurement-review.service';
import { measurement } from './measurement.spec-helper';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));
const path = '/lms/measurement-evidence';
const runId = randomUUID();
const body = { runId, intentId: randomUUID(), reason: 'Review retained run' };
let app: INestApplication;
let store: ReturnType<typeof grantTables>;
const records = () => {
  const rows: object[] = [];
  return {
    rows,
    findFirst: async () => null,
    create: async ({ data }: { data: object }) => {
      rows.push(data);
      return { id: randomUUID() };
    },
  };
};
let evidence: ReturnType<typeof records>;
let assignments: MeasurementAssignment[];
let session: { sub: string; tenant_id: string; actorSub?: string };
const get = () => request(app.getHttpServer()).get(path);
const post = (extra = {}) =>
  request(app.getHttpServer())
    .post(path)
    .send({ ...body, ...extra });

beforeEach(async () => {
  store = grantTables([staffGrant(), namedGrant(operation)]);
  store.profiles.rows.push({
    id: OTHER,
    tenant_id: TENANT,
    archived_at: null,
    status: 'active',
  });
  jest.spyOn(store.access_grants, 'findMany');
  evidence = records();
  Object.assign(store, {
    lms_measurement_evidence: evidence,
    tenant_owner_records: { findFirst: async () => null },
    audit_logs: { findFirst: async () => null },
    $executeRaw: async () => 1,
    $transaction: (work: (db: object) => Promise<unknown>) => work(store),
  });
  withPrincipalReads(store);
  session = { sub: PERSON, tenant_id: TENANT };
  assignments = [
    {
      tenantId: TENANT,
      schoolId: SCHOOL,
      reviewer: PERSON,
      runs: [
        {
          runId,
          baseVersion: 0,
          retained: { ...measurement(), preparedBy: OTHER },
        },
      ],
    },
  ];
  const module = await Test.createTestingModule({
    imports: [LmsEvidenceModule, UxJourneysModule],
  })
    .overrideProvider(ReleaseAuthorityProfileReader)
    .useValue({ installed: () => false })
    .overrideProvider(RELEASE_ADMISSION_SET)
    .useValue({
      ...EMPTY_RELEASE_ADMISSION,
      projection: buildProjectionAdmission(['BP-GRANT-ISSUE-001']),
    })
    .overrideProvider(PrismaService)
    .useValue(store)
    .overrideProvider(MEASUREMENT_ASSIGNMENTS)
    .useValue(assignments)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(ctx: ExecutionContext) {
        ctx.switchToHttp().getRequest<{ user: object }>().user = session;
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});
afterEach(() => app.close());

const projected = async () => {
  const response = await request(app.getHttpServer())
    .get('/me/capabilities?surface=portal&limit=100')
    .expect(200);
  return (response.body as { items: { operation_id: string }[] }).items.map(
    (item) => item.operation_id,
  );
};
const operation = 'lms.measurement.evidence.record';
it('AC1 projects the operation for a current school grant', async () => {
  expect(await projected()).toContain(operation);
  store.access_grants.rows.pop();
  expect(await projected()).not.toContain(operation);
});

it('AC1 lists and records an assigned run using access grants only', async () => {
  expect(
    store.access_grants.rows.every((row) => row.principal_id === PERSON),
  ).toBe(true);
  const page = await get().expect(200);
  expect(page.body).toEqual({
    pagination: 'LIVE_KEYSET',
    items: [
      {
        runId,
        journey: 'read',
        device: 'cohort-phone',
        network: 'adverse',
        artifactHash: 'a'.repeat(64),
      },
    ],
    nextAfter: null,
  });
  const receipt = await post().expect(201);
  expect(receipt.body.version).toBe(1);
  expect(evidence.rows).toMatchObject([
    { passed: true, recorded_by_tool: 'retained-runner', bytes: 1000n },
  ]);
});
it.each([
  'missing grant',
  'foreign tenant',
  'sibling school',
  'support',
  'unassigned',
])('AC2 refuses %s on both routes', async (kind) => {
  if (kind === 'missing grant') store.access_grants.rows.pop();
  if (kind === 'foreign tenant') session.tenant_id = FOREIGN;
  if (kind === 'sibling school')
    store.access_grants.rows[1].organization_id = SIBLING;
  if (kind === 'support') session.actorSub = OTHER;
  if (kind === 'unassigned') assignments.length = 0;
  if (kind !== 'unassigned') expect(await projected()).not.toContain(operation);
  await get().expect(403);
  await post().expect(403);
  if (kind === 'support')
    expect(store.access_grants.findMany).not.toHaveBeenCalled();
  expect(evidence.rows).toHaveLength(0);
});
it('AC2 rejects an unrelated run and a revoked grant', async () => {
  await post({ runId: randomUUID() }).expect(404);
  const grant = store.access_grants.rows.at(-1);
  store.access_grant_revocations.rows.push({
    tenant_id: TENANT,
    grant_id: grant?.id,
    organization_id: SCHOOL,
  });
  await post().expect(403);
  expect(evidence.rows).toHaveLength(0);
});
it('AC1 checks the session factor for reads, writes and retries', async () => {
  store.access_grants.rows[1].mfa_condition = 'REQUIRED';
  Object.assign(session, { sessionId: 'session-1' });
  let live = false;
  Object.assign(store, {
    $queryRaw: async () =>
      live
        ? [
            {
              factor_id: 'factor-1',
              elevated_at: new Date(),
              principal_epoch: 1,
            },
          ]
        : [],
  });
  expect((await get().expect(403)).body.code).toBe('SECURITY.STEP_UP.REQUIRED');
  await post().expect(403);
  expect(evidence.rows).toHaveLength(0);
  live = true;
  await get().expect(200);
  await post().expect(201);
  live = false;
  await get().expect(403);
  await post().expect(403);
  expect(evidence.rows).toHaveLength(1);
});

it('AC1 refuses revocation between admission and the transaction', async () => {
  Object.assign(store, {
    $transaction: (work: (db: object) => Promise<unknown>) => {
      store.access_grants.rows.pop();
      return work(store);
    },
  });
  const result = await post().expect(409);
  expect(result.body.code).toBe('LMS_EVIDENCE_APPROVER_REQUIRED');
  expect(evidence.rows).toHaveLength(0);
});

it('AC3 rejects forged results and self approval', async () => {
  await post({ passed: true }).expect(400);
  assignments[0].runs[0].retained.preparedBy = PERSON;
  const result = await post().expect(409);
  expect(result.body.code).toBe('LMS_EVIDENCE_SELF_APPROVAL');
  expect(evidence.rows).toHaveLength(0);
});
