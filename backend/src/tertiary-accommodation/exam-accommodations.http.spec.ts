import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { SupabaseGuard } from '../auth/supabase.guard';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryAccommodationModule } from './tertiary-accommodation.module';

const path = '/tertiary/exam-accommodations';
const id = '11111111-1111-4111-8111-111111111111';
const draft = '22222222-2222-4222-8222-222222222222';
const read = 'exam.arrangements.read';
const approve = 'exam.arrangements.approve';
const payload = { reason: 'private basis', intent_id: id };
const decision = { request_id: draft, operational_adjustments: ['scribe'] };
let actor = 'reader',
  tenant = 'tenant',
  school = 'school',
  support = false,
  elevated = true,
  revoked = false;
let ops = [read];
const grants = jest.fn(({ where }) =>
  where.tenant_id === 'tenant' &&
  where.principal_id === actor &&
  ops.includes(where.operations.has)
    ? [{ id: 'grant', organization_id: school }]
    : [],
);
const create = jest.fn(({ data }) => ({ ...data, id: draft }));
const record = jest.fn(({ data }) => data);
const row = {
  id,
  school: 'school',
  student: 'student',
  label: 'Amina • Term 1',
};
let pending: { id: string; requested_by: string; reason: string } | null;
const db = {
  access_grants: { findMany: grants },
  access_grant_revocations: {
    findMany: () => (revoked ? [{ grant_id: 'grant' }] : []),
  },
  organizations: {
    findMany: () => [
      { id: school, type: 'school', is_active: true, archived_at: null },
    ],
  },
  tenants: { findFirst: () => ({ timezone: 'UTC' }) },
  $queryRaw: jest.fn(({ values }) =>
    values.includes('tenant') && values.includes('school') ? [row] : [],
  ),
  $transaction: (fn: (tx: object) => Promise<object>) => fn(db),
  university_exam_arrangement_requests: {
    create,
    findFirst: ({ where }: { where: { intent_id?: string } }) =>
      where.intent_id ? null : pending,
  },
  university_exam_accommodation_decisions: {
    create: record,
    findFirst: () => null,
  },
};
let app: INestApplication;
let server: App;
beforeAll(async () => {
  const mod = await Test.createTestingModule({
    imports: [TertiaryAccommodationModule],
  })
    .overrideProvider(PrismaService)
    .useValue(db)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(ctx: ExecutionContext) {
        const req = ctx.switchToHttp().getRequest<{ user: object }>();
        req.user = {
          sub: actor,
          tenant_id: tenant,
          impersonationSessionId: support ? 'support' : undefined,
        };
        attachSnapshot(req, {
          subjectId: actor,
          tenantId: tenant,
          assurance: elevated ? 'aal2' : 'aal1',
          leafSchoolId: null,
          userActive: true,
          tenantActive: true,
          subscriptionActive: true,
          revoked: false,
          capabilities: new Set(),
          takenAt: new Date().toISOString(),
        });
        return true;
      },
    })
    .compile();
  app = mod.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();
  server = app.getHttpServer();
});
afterAll(async () => app.close());
beforeEach(() => {
  actor = 'reader';
  ops = [read];
  school = 'school';
  tenant = 'tenant';
  support = false;
  elevated = true;
  revoked = false;
  pending = null;
  jest.clearAllMocks();
});
async function submit() {
  await request(server).post(`${path}/${id}/draft`).send(payload).expect(201);
  pending = { ...create.mock.calls[0][0].data, id: draft };
}
it('AC1 picks, drafts and approves without listing or copying the reason', async () => {
  await submit();
  actor = 'approver';
  ops = [approve];
  const list = await request(server).get(path).expect(200);
  expect(list.body.data).toEqual([
    { id, label: row.label, canDraft: false, canApprove: true },
  ]);
  expect(JSON.stringify(list.body)).not.toContain(payload.reason);
  const detail = await request(server).get(`${path}/${id}`).expect(200);
  expect(detail.body).toMatchObject({
    reason: payload.reason,
    request_id: draft,
  });
  await request(server)
    .post(`${path}/${id}/approve`)
    .send(decision)
    .expect(201);
  expect(record.mock.calls[0][0].data).toMatchObject({
    decision_status: 'approved',
    recorded_by: actor,
    operational_adjustments: ['scribe'],
  });
  expect(JSON.stringify(record.mock.calls)).not.toContain(payload.reason);
});
it.each(['absent', 'tenant', 'support', 'mfa', 'revoked', 'school'])(
  'AC2 denies %s across routes',
  async (mode) => {
    ops = mode === 'absent' ? [] : [read, approve];
    if (mode === 'tenant') tenant = 'other';
    if (mode === 'school') school = 'other';
    support = mode === 'support';
    elevated = mode !== 'mfa';
    revoked = mode === 'revoked';
    if (mode === 'school')
      await request(server)
        .get(path)
        .expect(200, { data: [], pagination: 'LIVE_KEYSET' });
    else await request(server).get(path).expect(403);
    const status = mode === 'school' ? 404 : 403;
    await request(server).get(`${path}/${id}`).expect(status);
    await request(server)
      .post(`${path}/${id}/draft`)
      .send(payload)
      .expect(status);
    await request(server)
      .post(`${path}/${id}/approve`)
      .send(decision)
      .expect(status);
    if (support || !elevated) expect(grants).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  },
);
it('AC3 refuses a drafter holding both permissions', async () => {
  await submit();
  ops.push(approve);
  await request(server)
    .post(`${path}/${id}/approve`)
    .send(decision)
    .expect(403);
  expect(record).not.toHaveBeenCalled();
});
