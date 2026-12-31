/**
 * Feature 96 FR-016: POST /enrollments/:id/withdraw over HTTP for a membership
 * id, through the real controller, capability guard, write-scope guard and
 * service on the whole migration chain. Authentication is a fixture guard.
 */
import { randomUUID } from 'node:crypto';
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { EnrolmentExitController } from '../enrollments/enrolment-exit.controller';
import { EnrolmentExitService } from '../enrollments/enrolment-exit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  seedCohort,
  seedMembership,
  seedSchool,
  seedStudent,
  seedTenant,
  seedUser,
  startChainDb,
  type SeededSchool,
} from './enrolment-read-db.spec-helper';

const granted: string[] = [];
jest.mock('../auth/role-grants/school-capability-grants.helper', () => {
  const actual = jest.requireActual<object>(
    '../auth/role-grants/school-capability-grants.helper',
  );
  return {
    ...actual,
    schoolCapabilityGrants: jest.fn(async () =>
      granted.map((organizationId) => ({
        organizationId,
        capability: 'BP-PROGRESSION-WITHDRAW-001',
      })),
    ),
  };
});

describe('FR-016 withdrawal route', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let app: INestApplication;
  let school: SeededSchool;
  let sibling: SeededSchool;
  let foreign: SeededSchool;
  let userId = '';

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    const tenant = await seedTenant(prisma);
    school = await seedSchool(prisma, tenant);
    sibling = await seedSchool(prisma, tenant);
    foreign = await seedSchool(prisma, await seedTenant(prisma));
    userId = await seedUser(prisma, tenant);
    const module = await Test.createTestingModule({
      controllers: [EnrolmentExitController],
      providers: [
        EnrolmentExitService,
        AuditService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
          req.user = {
            sub: userId,
            tenant_id: school.tenantId,
            email: 'withdrawal@example.test',
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  }, 600_000);

  afterAll(async () => {
    await app.close();
    await db.stop();
  });

  async function member(s: SeededSchool) {
    const learner = await seedStudent(prisma, s);
    return seedMembership(prisma, s, learner, await seedCohort(prisma, s));
  }
  const withdraw = (id: string) =>
    request(app.getHttpServer()).post(`/enrollments/${id}/withdraw`).send({
      effective_at: '2026-03-02T09:00:00.000Z',
      reason_code: 'VOLUNTARY',
      intent_id: randomUUID(),
    });
  const ends = (membershipId: string) =>
    prisma.enrolment_membership_ends.count({
      where: { membership_id: membershipId },
    });

  it('AC4 a membership id is withdrawn over HTTP', async () => {
    granted.splice(0, granted.length, school.schoolId);
    const id = await member(school);
    const response = await withdraw(id);
    expect(response.status).toBe(200);
    // The civil day is a date, never a timestamp (column @db.Date).
    expect(response.body).toMatchObject({
      enrolment_id: id,
      ended_on: '2026-03-02',
    });
    const read = await request(app.getHttpServer()).get(
      `/enrollments/${id}/exit`,
    );
    expect(read.status).toBe(200);
    expect(read.body).toMatchObject({ ended_on: '2026-03-02' });
    await expect(ends(id)).resolves.toBe(1);
  });

  it('AC4 a sibling school, another tenant and an unknown id answer 404', async () => {
    granted.splice(0, granted.length, school.schoolId);
    for (const id of [await member(sibling), await member(foreign)]) {
      await expect(withdraw(id).then((r) => r.status)).resolves.toBe(404);
      await expect(ends(id)).resolves.toBe(0);
    }
    await expect(withdraw(randomUUID()).then((r) => r.status)).resolves.toBe(
      404,
    );
  });

  it('AC4 the school predicate of the guard follows the grant', async () => {
    granted.splice(0, granted.length, sibling.schoolId);
    const id = await member(school);
    await expect(withdraw(id).then((r) => r.status)).resolves.toBe(404);
    await expect(ends(id)).resolves.toBe(0);
  });
});
