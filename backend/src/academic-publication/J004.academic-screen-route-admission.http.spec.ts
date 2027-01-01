/**
 * J004, J046, J047, J048: the real controllers and SchoolCapabilityGuard over
 * the grant store. Only the session guard is replaced. The people hold
 * access_grants rows and no user_roles row.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  academicSession,
  academicAuthorityRows,
} from './academic-factor.spec-helper';
import { NamedApproverService } from '../approver-grants/named-approver.service';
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

async function boot(grantTenant = TENANT_A, labelOnly = false) {
  const grants = grantStoreFake();
  for (const principal_id of [STAFF, ADMIN])
    seedGrant(grants, {
      principal_id,
      role: 'school_administrator',
      granted_by: ADMIN,
      tenant_id: grantTenant,
    });
  const nomination = jest.fn().mockResolvedValue(undefined);
  const policies: Row[] = [];
  const db = Object.assign(grants, {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          labelOnly
            ? [{ user_id: STAFF_2, organization_id: SCHOOL_A, role: 'admin' }]
            : [],
        ),
    },
    academic_publication_policies: policyTable(policies),
    $queryRaw: async (query: { text?: string }) =>
      academicAuthorityRows(query) ?? [],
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
      {
        provide: NamedApproverService,
        useValue: {
          requireNamedApprover: jest.fn(),
          requireNamedApproverInTransaction: nomination,
        },
      },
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
        academicSession(
          req,
          req.headers['x-who'],
          TENANT_A,
          req.headers['x-factor'],
        );
        req.user = {
          sub: req.headers['x-who'],
          sessionId: 'session-1',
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
  return { app, db, policies, assignments, cohorts, nomination };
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
  it.each(['missing', 'expired'])(
    'AC1 refuses %s proof before draft disclosure or effects',
    async (proof) => {
      const { app, db, assignments, cohorts, policies, nomination } =
        await boot();
      try {
        const server = app.getHttpServer();
        const saved = await request(server)
          .post(WRITES[0])
          .set('x-who', STAFF)
          .send(DRAFT)
          .expect(201);
        const read = jest.spyOn(db.academic_publication_policies, 'findFirst');
        const open = '/academic-publication/policy/drafts/open';
        const sign = `/academic-publication/policy/drafts/${saved.body.id}/sign`;
        for (const path of [
          open,
          sign,
          ...WRITES,
          '/academic/assignments',
          '/academic/cohorts',
        ]) {
          const call =
            path === open
              ? request(server).get(path)
              : request(server).post(path);
          const denied = await call
            .set('x-who', ADMIN)
            .set('x-factor', proof)
            .expect(403);
          expect(denied.text).toContain('SECURITY.STEP_UP.REQUIRED');
          expect(denied.text).not.toContain('bulk_grade_draft_enabled');
        }
        expect(read).not.toHaveBeenCalled();
        expect(assignments.end).not.toHaveBeenCalled();
        expect(assignments.supersede).not.toHaveBeenCalled();
        expect(cohorts.supersede).not.toHaveBeenCalled();
        expect(policies).toHaveLength(1);
        await request(server).get(open).set('x-who', ADMIN).expect(200);
        await request(server).post(sign).set('x-who', ADMIN).expect(201);
        expect(nomination).toHaveBeenCalledWith(
          db,
          TENANT_A,
          SCHOOL_A,
          'academic.publication_policy',
          ADMIN,
        );
        await request(server).post(sign).set('x-who', ADMIN).expect(409);
        expect(policies.filter((row) => row.signed_at)).toHaveLength(1);
      } finally {
        await app.close();
      }
    },
  );

  it('AC2 another session saves while the signature awaits nomination; only the new version can win', async () => {
    const { app, nomination, policies } = await boot();
    try {
      const server = app.getHttpServer();
      const save = () =>
        request(server)
          .post(WRITES[0])
          .set('x-who', STAFF)
          .send(DRAFT)
          .expect(201);
      const sign = (id: string) =>
        request(server).post(`${WRITES[0]}/${id}/sign`).set('x-who', ADMIN);
      const first = await save();
      const opened = await request(server)
        .get(`${WRITES[0]}/open`)
        .set('x-who', ADMIN)
        .expect(200);
      expect(opened.body.policy.id).toBe(first.body.id);
      nomination.mockRejectedValueOnce(
        new ForbiddenException('Named approver required'),
      );
      await sign(first.body.id).expect(403);
      expect(policies[0].signed_at).toBeNull();
      nomination.mockImplementationOnce(async () => {
        await save();
      });
      await sign(first.body.id).expect(409);
      expect(policies[0].signed_at).toBeNull();
      await sign(String(policies[1].id)).expect(201);
      expect(policies[1].signed_by).toBe(ADMIN);
    } finally {
      await app.close();
    }
  });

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
    ['role label only', TENANT_A, { 'x-who': STAFF_2 }, 403],
    ['a grant in another tenant', TENANT_B, { 'x-who': STAFF }, 403],
    [
      'a support session',
      TENANT_A,
      { 'x-who': STAFF, 'x-impersonated': '1' },
      403,
    ],
    ['a sibling school', TENANT_A, { 'x-who': STAFF }, 404],
  ])('refuses %s on every write', async (label, tenant, headers, status) => {
    const { app, policies, assignments, cohorts } = await boot(
      tenant,
      label === 'role label only',
    );
    const query =
      label === 'a sibling school' ? `?organization_id=${SCHOOL_A2}` : '';
    await request(app.getHttpServer())
      .get(WRITES[0] + '/open' + query)
      .set(headers as Record<string, string>)
      .expect(status);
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
