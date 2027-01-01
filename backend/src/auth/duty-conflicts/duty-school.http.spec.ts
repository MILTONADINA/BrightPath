import { randomUUID } from 'node:crypto';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { approverOperation } from '../../approver-grants/approver-families';
import {
  ADMIN,
  PERSON,
  OTHER,
  SCHOOL,
  SIBLING,
  TENANT,
  FOREIGN,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseGuard } from '../supabase.guard';
import { DutyConflictsModule } from './duty-conflicts.module';
import { DutyRulesService } from './duty-rules.service';
import {
  dutySnapshot,
  MemoryDutyRuleRepository,
} from './duty-rules.spec-helper';
import { issueConflictingGrant } from './duty-issue.spec-helper';

const path = '/access/duty-rules/school/drafts';
const body = {
  intent_id: randomUUID(),
  organization_id: SCHOOL,
  reason: 'Separate duties',
  base_version: 0,
  pairs: [{ operation_a: 'payroll.prepare', operation_b: 'assignment.grade' }],
};

describe('J168 school HTTP', () => {
  let app: INestApplication;
  let actor = ADMIN;
  let tenant = TENANT;
  let factor = true;
  let fresh = true;
  let live = true;
  let proofSession = 'session';
  let verifiedAtMs = Date.now();
  let repo: MemoryDutyRuleRepository;
  let data: ReturnType<typeof world>;
  beforeEach(async () => {
    data = world(false);
    actor = ADMIN;
    tenant = TENANT;
    factor = true;
    fresh = true;
    live = true;
    proofSession = 'session';
    verifiedAtMs = Date.now();
    repo = new MemoryDutyRuleRepository();
    data.seed({
      role: null,
      operations: ['access.duty_conflicts.draft'],
      mfa_condition: 'REQUIRED',
    });
    for (const principal_id of [PERSON, OTHER]) {
      data.seed({ principal_id });
      data.nominated({
        principal_id,
        operations: [approverOperation('access.duty_conflicts')],
      });
    }
    const query = data.db.$queryRaw;
    Object.assign(data.db, {
      $queryRaw: jest.fn((sql: Parameters<typeof query>[0]) => {
        if (sql?.text?.includes('auth_mfa_elevations')) {
          expect(sql.values).toEqual([actor, 'session']);
          return live
            ? [
                {
                  factor_id: 'factor',
                  elevated_at: new Date(),
                  principal_epoch: 1,
                },
              ]
            : [];
        }
        return query(sql);
      }),
      session_reauth_proofs: {
        findFirst: () => ({
          authenticated_at: fresh ? new Date() : new Date(0),
          method: 'password',
        }),
      },
    });
    const moduleRef = await Test.createTestingModule({
      imports: [DutyConflictsModule],
    })
      .overrideProvider(PrismaService)
      .useValue(data.prisma)
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest();
          req.user = { sub: actor, tenant_id: tenant, sessionId: 'session' };
          attachSnapshot(
            req,
            dutySnapshot(
              actor,
              proofSession,
              tenant,
              SCHOOL,
              factor,
              verifiedAtMs,
            ),
          );
          return true;
        },
      })
      .compile();
    jest
      .spyOn(DutyRulesService.prototype, 'repository')
      .mockImplementation(() => repo);
    app = moduleRef.createNestApplication();
    await app.init();
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    await app.close();
  });
  const draft = (school = SCHOOL) =>
    request(app.getHttpServer())
      .post(path)
      .send({ ...body, organization_id: school });
  const decide = (step: string, intent = randomUUID()) =>
    request(app.getHttpServer())
      .post(`${path}/${repo.drafts[0].id}/${step}`)
      .send({ intent_id: intent, organization_id: SCHOOL });
  it.each(['approvals', 'publications'])(
    'AC1 %s refuses password alone, expired proof, loss at lock and unproven replay',
    async (step) => {
      await draft().expect(201);
      actor = PERSON;
      if (step === 'publications') await decide('approvals').expect(201);
      const intent = randomUUID();
      const act = () => decide(step, intent);
      const rows = step === 'approvals' ? repo.approvals : repo.publications;
      const before = data.db.$transaction.mock.calls.length;
      factor = live = false;
      await act().expect(403);
      expect(data.db.$transaction.mock.calls).toHaveLength(before);
      factor = live = true;
      verifiedAtMs = 1;
      await act().expect(403);
      verifiedAtMs = Date.now();
      proofSession = 'other-session';
      await act().expect(403);
      expect(data.db.$transaction.mock.calls).toHaveLength(before);
      proofSession = 'session';
      fresh = false;
      await act().expect(403);
      fresh = true;
      data.db.$executeRaw.mockImplementationOnce(async () => {
        live = false;
        return 1;
      });
      await act().expect(403);
      expect(rows).toHaveLength(0);
      live = true;
      await act().expect(201);
      factor = live = false;
      await act().expect(403);
      expect(rows).toHaveLength(1);
    },
  );
  it('AC2 named approval and publication, AC3 withdrawn nomination', async () => {
    await draft().expect(201);
    await decide('approvals').expect(403);
    actor = PERSON;
    await decide('approvals').expect(201);
    actor = OTHER;
    const nomination = data.db.access_grants.rows.find(
      (r) => r.principal_id === PERSON && r.role === null,
    )!;
    nomination.status = 'REVOKED';
    await decide('publications').expect(403);
    expect(repo.publications).toHaveLength(0);
    nomination.status = 'ACTIVE';
    await decide('publications').expect(201);
    expect(repo.publications).toHaveLength(1);
    await issueConflictingGrant(data, repo);
  });
  it('AC3 other tenant, sibling school, unproven factor and AC4 same intent', async () => {
    tenant = FOREIGN;
    await draft().expect(403);
    tenant = TENANT;
    await draft(SIBLING).expect(403);
    factor = false;
    await draft().expect(403);
    factor = true;
    fresh = false;
    await draft().expect(403);
    fresh = true;
    await draft().expect(201);
    await draft().expect(201);
    factor = false;
    await draft().expect(403);
    expect(repo.drafts).toHaveLength(1);
  });
  it('AC-D refuses loss of reauth while waiting for the school lock', async () => {
    data.db.$executeRaw.mockImplementationOnce(async () => {
      fresh = false;
      return 1;
    });
    await draft().expect(403);
    expect(repo.drafts).toHaveLength(0);
  });
});
