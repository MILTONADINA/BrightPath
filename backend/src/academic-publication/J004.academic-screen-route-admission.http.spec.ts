/**
 * J004, J046, J047, J048: the real controllers and SchoolCapabilityGuard over
 * the grant store. Only the session guard is replaced. The people hold
 * access_grants rows and no user_roles row.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AcademicAssignmentVersionController } from '../academic-versions/academic-assignment-version.controller';
import { AcademicAssignmentVersionService } from '../academic-versions/academic-assignment-version.service';
import { AcademicCohortVersionController } from '../academic-versions/academic-cohort-version.controller';
import { AcademicCohortVersionService } from '../academic-versions/academic-cohort-version.service';
import {
  ADMIN,
  grantStoreFake,
  SCHOOL_A,
  SCHOOL_A2,
  seedGrant,
  STAFF,
  STAFF_2,
  TENANT_A,
  TENANT_B,
} from '../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { loadSignedAcademicPolicy } from './academic-publication-policy.helper';
import { AcademicPublicationPolicyController } from './academic-publication-policy.controller';
import { AcademicPublicationPolicyService } from './academic-publication-policy.service';

// The chained audit fact is the writer's own specs' subject, not admission's.
jest.mock('../audit/integrity/audit-fact-writer.helper', () => ({
  appendAuditFact: jest.fn(),
}));

type Row = Record<string, unknown>;

const DRAFT = {
  moderation_required: false,
  appeal_enabled: false,
  appeal_window_days: null,
  appeal_evidence_minimum: null,
  bulk_attendance_enabled: false,
  bulk_grade_draft_enabled: false,
};

const matches = (row: Row, where: Row = {}) =>
  Object.entries(where).every(([key, want]) =>
    want && typeof want === 'object'
      ? row[key] !== null // { not: null }
      : row[key] === want,
  );

function policyTable(rows: Row[]) {
  return {
    findFirst: async ({ where }: { where: Row }) =>
      [...rows]
        .sort((a, b) => Number(b.version) - Number(a.version))
        .find((row) => matches(row, where)) ?? null,
    create: async ({ data }: { data: Row }) => {
      const row = { id: randomUUID(), ...data };
      rows.push(row);
      return row;
    },
    updateMany: async ({ where, data }: { where: Row; data: Row }) => {
      const found = rows.filter((row) => matches(row, where));
      found.forEach((row) => Object.assign(row, data));
      return { count: found.length };
    },
  };
}

async function boot(grantTenant = TENANT_A) {
  const grants = grantStoreFake();
  for (const principal_id of [STAFF, ADMIN])
    seedGrant(grants, {
      principal_id,
      role: 'school_administrator',
      granted_by: ADMIN,
      tenant_id: grantTenant,
    });
  const policies: Row[] = [];
  const db = Object.assign(grants, {
    academic_publication_policies: policyTable(policies),
    $transaction: async (effect: (tx: unknown) => unknown) => effect(db),
  });
  const assignments = {
    supersede: jest.fn().mockResolvedValue({}),
    end: jest.fn().mockResolvedValue({}),
  };
  const cohorts = {
    supersede: jest.fn().mockResolvedValue({}),
  };
  const module = await Test.createTestingModule({
    controllers: [
      AcademicPublicationPolicyController,
      AcademicAssignmentVersionController,
      AcademicCohortVersionController,
    ],
    providers: [
      { provide: PrismaService, useValue: db },
      AcademicPublicationPolicyService,
      { provide: AcademicAssignmentVersionService, useValue: assignments },
      { provide: AcademicCohortVersionService, useValue: cohorts },
    ],
  })
    .useMocker(() => ({}))
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{
          headers: Record<string, string>;
          user?: object;
        }>();
        req.user = {
          sub: req.headers['x-who'],
          tenant_id: TENANT_A,
          ...(req.headers['x-impersonated']
            ? { actorSub: ADMIN, impersonationSessionId: 'imp-1' }
            : {}),
        };
        return true;
      },
    })
    .compile();
  const app: INestApplication = module.createNestApplication();
  await app.init();
  return { app, db, policies, assignments, cohorts };
}

const key = randomUUID();
const WRITES = [
  '/academic-publication/policy/drafts',
  `/academic-publication/policy/drafts/${key}/sign`,
  `/academic/assignments/${key}/supersede`,
  `/academic/assignments/${key}/end`,
  `/academic/cohorts/${key}/supersede`,
];

describe('J004 J046 J047 J048 admission of the academic screen writes', () => {
  it('BP-ASSESSMENT-POLICY-001 one holder drafts, another signs, and the grade workflow finds it', async () => {
    const { app, db } = await boot();
    const server = app.getHttpServer();
    const actor = {
      tenantId: TENANT_A,
      organizationId: SCHOOL_A,
    } as never;
    await expect(
      loadSignedAcademicPolicy(db as never, actor),
    ).rejects.toThrow();
    const draft = await request(server)
      .post(WRITES[0])
      .set('x-who', STAFF)
      .send(DRAFT)
      .expect(201);
    await request(server)
      .post(
        `/academic-publication/policy/drafts/${(draft.body as Row).id}/sign`,
      )
      .set('x-who', ADMIN)
      .expect(201);
    await expect(
      loadSignedAcademicPolicy(db as never, actor),
    ).resolves.toMatchObject({ bulkGradeDraftEnabled: false });
    await app.close();
  });

  it('FR-025 the drafter is refused as signer and a second holder reopens that exact draft', async () => {
    const { app, policies } = await boot();
    const server = app.getHttpServer();
    const open = () =>
      request(server)
        .get('/academic-publication/policy/drafts/open')
        .set('x-who', ADMIN)
        .expect(200);
    expect((await open()).body).toEqual({ policy: null });
    const draft = await request(server)
      .post(WRITES[0])
      .set('x-who', STAFF)
      .send(DRAFT)
      .expect(201);
    const id = (draft.body as { id: string }).id;
    const sign = (who: string) =>
      request(server)
        .post(`/academic-publication/policy/drafts/${id}/sign`)
        .set('x-who', who);
    await sign(STAFF).expect(409);
    expect(policies[0].signed_at).toBeNull();
    expect((await open()).body).toMatchObject({ policy: { id } });
    await sign(ADMIN).expect(201);
    expect((await open()).body).toEqual({ policy: null });
    await app.close();
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 BP-ACADEMIC-COHORT-001 a grant holder supersedes and ends', async () => {
    const { app, assignments, cohorts } = await boot();
    const body = {
      intent_id: randomUUID(),
      base_version_no: 1,
      cohort_version_id: randomUUID(),
      calendar_version_id: randomUUID(),
      subject_code: 'MATH',
      name: 'Form 1',
      level_code: 'F1',
      capacity: 40,
      effective_from: '2027-01-05',
      effective_to: '2027-03-05',
    };
    const app_ = app.getHttpServer();
    const post = (path: string, fields: (keyof typeof body)[]) =>
      request(app_)
        .post(path)
        .set('x-who', STAFF)
        .send(Object.fromEntries(fields.map((f) => [f, body[f]])))
        .expect(201);
    await post(WRITES[2], ['intent_id', 'base_version_no']);
    await post(WRITES[3], ['intent_id', 'base_version_no', 'effective_to']);
    await post(WRITES[4], ['intent_id', 'base_version_no']);
    expect(assignments.supersede).toHaveBeenCalled();
    expect(assignments.end).toHaveBeenCalled();
    expect(cohorts.supersede).toHaveBeenCalled();
    await app.close();
  });

  it.each([
    ['no grant', TENANT_A, { 'x-who': STAFF_2 }, 403],
    ['a grant in another tenant', TENANT_B, { 'x-who': STAFF }, 403],
    [
      'a support session',
      TENANT_A,
      { 'x-who': STAFF, 'x-impersonated': '1' },
      403,
    ],
    ['a sibling school', TENANT_A, { 'x-who': STAFF }, 404],
  ])('refuses %s on every write', async (label, tenant, headers, status) => {
    const { app, policies, assignments, cohorts } = await boot(tenant);
    const query =
      label === 'a sibling school' ? `?organization_id=${SCHOOL_A2}` : '';
    for (const route of WRITES)
      await request(app.getHttpServer())
        .post(route + query)
        .set(headers as Record<string, string>)
        .send({})
        .expect(status);
    expect(policies).toEqual([]);
    for (const write of [
      assignments.supersede,
      assignments.end,
      cohorts.supersede,
    ])
      expect(write).not.toHaveBeenCalled();
    await app.close();
  });
});
