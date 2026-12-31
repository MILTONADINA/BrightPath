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
import { MemoryDutyRuleRepository } from './duty-rules.spec-helper';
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
  let repo: MemoryDutyRuleRepository;
  let data: ReturnType<typeof world>;
  beforeEach(async () => {
    data = world(false);
    actor = ADMIN;
    tenant = TENANT;
    factor = true;
    fresh = true;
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
    Object.assign(data.db, {
      session_reauth_proofs: {
        findFirst: () => (fresh ? { authenticated_at: new Date() } : null),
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
          const snapshot = {
            kind: 'request',
            subjectId: actor,
            tenantId: tenant,
            leafSchoolId: SCHOOL,
            userActive: true,
            tenantActive: true,
            subscriptionActive: true,
            assurance: 'aal2' as const,
            revoked: false,
            capabilities: new Set<string>(),
            takenAt: new Date().toISOString(),
            mfa: { sessionProven: factor },
          };
          attachSnapshot(req, snapshot);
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
  const decide = (step: string) =>
    request(app.getHttpServer())
      .post(`${path}/${repo.drafts[0].id}/${step}`)
      .send({ intent_id: randomUUID(), organization_id: SCHOOL });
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
