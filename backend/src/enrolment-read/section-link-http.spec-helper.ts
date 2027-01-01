/**
 * Feature 96 FR-013: the HTTP world of the round 3 contract tests: the real
 * module, guards and replay interceptor on the whole migration chain. Only the
 * session guard is stood in for; it builds the real request snapshot, so the
 * second factor is read from `auth_mfa_elevations`.
 */
import { randomUUID } from 'node:crypto';
import {
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { approverOperation } from '../approver-grants/approver-families';
import { AuditModule } from '../audit/audit.module';
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { EnrolmentCreateModule } from '../enrolment-create/enrolment-create.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicCohortVersionController } from '../academic-versions/academic-cohort-version.controller';
import { AcademicCohortVersionService } from '../academic-versions/academic-cohort-version.service';
import { EnrolmentExitController } from '../enrollments/enrolment-exit.controller';
import { EnrolmentExitService } from '../enrollments/enrolment-exit.service';
import {
  seedSchool,
  seedTenant,
  seedUser,
  startChainDb,
  type SeededSchool,
} from './enrolment-read-db.spec-helper';

const DAY = 86_400_000;

export const sessionOf = (userId: string) => `session-${userId}`;

export interface LinkWorld {
  prisma: PrismaService;
  app: INestApplication;
  tenantId: string;
  school: SeededSchool;
  sibling: SeededSchool;
  person(withFactor?: boolean): Promise<string>;
  /** A holder of the enrolment capability at a school. */
  admin(schoolId?: string): Promise<string>;
  /** A staff member the school named to publish and end links. */
  approver(schoolId?: string, withFactor?: boolean): Promise<string>;
  grant(
    principal: string,
    schoolId: string,
    role: string | null,
    operations: string[],
  ): Promise<string>;
  revoke(grantId: string, schoolId: string): Promise<void>;
  elevate(userId: string): Promise<void>;
  dropFactor(userId: string): Promise<void>;
  post(
    path: string,
    body: object,
    user: string,
    intent?: string,
    key?: string,
  ): request.Test;
  get(path: string, user: string): request.Test;
  stop(): Promise<void>;
}

function sessionGuard(prisma: PrismaService, tenantId: string) {
  return {
    canActivate: async (context: ExecutionContext) => {
      const req = context.switchToHttp().getRequest<{
        headers: Record<string, string | undefined>;
        user?: Record<string, unknown>;
      }>();
      const sub = req.headers['x-test-user'] as string;
      req.user = {
        sub,
        tenant_id: req.headers['x-test-tenant'] ?? tenantId,
        sessionId: sessionOf(sub),
        ...(req.headers['x-test-impersonated']
          ? { actorSub: randomUUID(), impersonationSessionId: 'imp-1' }
          : {}),
      };
      await requestAuthorizationSnapshot(prisma, req);
      return true;
    },
  };
}

export async function startLinkWorld(): Promise<LinkWorld> {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    ENCRYPTION_KEY: 'k'.repeat(32),
    BP_API_REPLAY_RETENTION_MS: String(30 * DAY),
  });
  const db = await startChainDb();
  const prisma = db.prisma;
  const tenantId = await seedTenant(prisma);
  const school = await seedSchool(prisma, tenantId);
  const sibling = await seedSchool(prisma, tenantId);

  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule, AuditModule, EnrolmentCreateModule],
    controllers: [AcademicCohortVersionController, EnrolmentExitController],
    providers: [
      AcademicCohortVersionService,
      EnrolmentExitService,
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue(sessionGuard(prisma, tenantId))
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();

  const elevate = async (userId: string) => {
    await prisma.$executeRaw(Prisma.sql`
      SELECT public.auth_mfa_elevate(${userId}::uuid, ${sessionOf(userId)}, 'factor-1')`);
  };
  const person = async (withFactor = true) => {
    const id = await seedUser(prisma, tenantId);
    await prisma.profiles.upsert({
      where: { id },
      create: { id, tenant_id: tenantId, status: 'active' },
      update: { tenant_id: tenantId, status: 'active' },
    });
    if (withFactor) await elevate(id);
    return id;
  };
  const grant: LinkWorld['grant'] = async (
    principal,
    schoolId,
    role,
    operations,
  ) => {
    const actor = randomUUID();
    const effective_from = new Date(Date.now() - DAY);
    const intent = { intent_id: randomUUID(), request_digest: 'a'.repeat(64) };
    const scope = { tenant_id: tenantId, organization_id: schoolId };
    return prisma.$transaction(async (tx) => {
      const row = await tx.access_grants.create({
        data: {
          ...scope,
          ...intent,
          scope_kind: 'SCHOOL',
          principal_id: principal,
          role,
          operations,
          delegable: false,
          granted_by: actor,
          effective_from,
          effective_to: new Date(Date.now() + 30 * DAY),
          status: 'ACTIVE',
          grant_key: randomUUID(),
        },
        select: { id: true },
      });
      if (role === null) {
        await tx.access_grant_events.create({
          data: {
            ...scope,
            ...intent,
            grant_id: row.id,
            kind: 'ISSUED',
            to_version: 1,
            effective_at: effective_from,
            actor_id: actor,
            reason: 'Named by the school',
          },
        });
      }
      return row.id;
    });
  };

  return {
    prisma,
    app,
    tenantId,
    school,
    sibling,
    person,
    elevate,
    grant,
    admin: async (schoolId = school.schoolId) => {
      const id = await person();
      await grant(id, schoolId, 'school_administrator', [
        'BP-ENROLMENT-CREATE-001',
        'BP-PROGRESSION-WITHDRAW-001',
      ]);
      return id;
    },
    approver: async (schoolId = school.schoolId, withFactor = true) => {
      const id = await person(withFactor);
      await grant(id, schoolId, 'teacher', ['BP-ATTENDANCE-COMMIT-001']);
      await grant(id, schoolId, null, [
        approverOperation('cohort_section_link'),
      ]);
      return id;
    },
    revoke: async (grantId, schoolId) => {
      const scope = { tenant_id: tenantId, organization_id: schoolId };
      const actor = randomUUID();
      const at = new Date();
      const intent = {
        intent_id: randomUUID(),
        request_digest: 'b'.repeat(64),
      };
      const reason = 'Withdrawn by the school';
      await prisma.$transaction(async (tx) => {
        const grant = await tx.access_grants.findFirstOrThrow({
          where: { ...scope, id: grantId },
          select: { role: true },
        });
        await tx.access_grant_revocations.create({
          data: {
            ...scope,
            ...intent,
            grant_id: grantId,
            revoked_by: actor,
            revoked_at: at,
            reason,
          },
        });
        if (grant.role !== null) return;
        await tx.access_grant_events.create({
          data: {
            ...scope,
            ...intent,
            grant_id: grantId,
            kind: 'REVOKED',
            to_version: 2,
            effective_at: at,
            actor_id: actor,
            reason,
          },
        });
      });
    },
    dropFactor: async (userId) => {
      await prisma.$executeRaw(Prisma.sql`
        SELECT public.auth_mfa_drop_elevations(${userId}::uuid)`);
    },
    post: (path, body, user, intent = randomUUID(), key = intent) => {
      const call = request(app.getHttpServer()).post(path);
      call.set('x-test-user', user);
      call.set('Idempotency-Key', key);
      return call.send({ ...body, intent_id: intent });
    },
    get: (path, user) =>
      request(app.getHttpServer()).get(path).set('x-test-user', user),
    stop: async () => {
      jest.restoreAllMocks();
      await app.close();
      await db.stop();
    },
  };
}
