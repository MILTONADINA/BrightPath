/**
 * Feature 69 FR-013 / AS-OG1: revoking an offline lease is held by a named
 * grant at the lease's school. The real offline module, capability service,
 * reader and lease service run; the database, sign-in, audit store and the
 * release profile (admission granted here) are replaced.
 */
import 'reflect-metadata';
import {
  CanActivate,
  ExecutionContext,
  Global,
  INestApplication,
  Module,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import {
  grantTables,
  intent,
  namedGrant,
  refusals,
  SCHOOL,
  type Signed,
  staffGrant,
  TEACHER,
  TENANT,
} from './lms-named-grant.spec-helper';
import { LmsOfflineExperienceModule } from './lms-offline-experience.module';
import { LMS_OFFLINE_PROFILE } from './lms-offline-profile';

const REVOKE = 'lms.offline.lease.revoke';
const LEASE = 'b7b7b7b7-b7b7-4b7b-8b7b-b7b7b7b7b7b7';

const audit = {
  log: jest.fn(),
  logAwait: jest.fn().mockResolvedValue(undefined),
};

@Global()
@Module({
  providers: [{ provide: AuditService, useValue: audit }],
  exports: [AuditService],
})
class AuditStubModule {}

function world(
  grants: Record<string, unknown>[],
  revocations: Record<string, unknown>[] = [],
) {
  const lease = {
    id: LEASE,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    authorization_id: 'authorization-1',
    device_id: 'device-1',
    principal_id: 'learner-1',
    issued_at: new Date(Date.now() - 3_600_000),
    expires_at: new Date(Date.now() + 3_600_000),
    revoked_at: null,
  };
  const leases = {
    findFirst: jest.fn().mockResolvedValue(lease),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const prisma: Record<string, unknown> = {
    ...grantTables(grants, revocations),
    lms_offline_leases: leases,
  };
  prisma.$transaction = (work: (tx: unknown) => unknown) => work(prisma);
  return { prisma, leases };
}

async function boot(prisma: object, signed: Partial<Signed> = {}) {
  const signIn: CanActivate = {
    canActivate: (context: ExecutionContext) => {
      const req = context.switchToHttp().getRequest<Record<string, unknown>>();
      req.user = { sub: TEACHER, tenant_id: TENANT, ...signed };
      return true;
    },
  };
  const moduleRef = await Test.createTestingModule({
    imports: [AuditStubModule, LmsOfflineExperienceModule],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideProvider(LMS_OFFLINE_PROFILE)
    .useValue({ enabledOperations: new Set([REVOKE]) })
    .overrideGuard(SupabaseGuard)
    .useValue(signIn)
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return app;
}

describe('LMS offline capabilities by named school grant (FR-013)', () => {
  let app: INestApplication;
  afterEach(() => app.close());

  const revoke = () =>
    request(app.getHttpServer())
      .post(`/offline/leases/${LEASE}/revoke`)
      .set('Idempotency-Key', 'revoke-1')
      .send({ intent_id: intent(1), reason: 'device_lost' });

  it('OWNER-GRANT-001 FR-013 AS-OG1: a named grant at the lease school revokes the lease', async () => {
    const w = world([staffGrant(), namedGrant(REVOKE)]);
    app = await boot(w.prisma);
    const res = await revoke();
    expect([res.status, res.body.code]).toEqual([200, undefined]);
    expect(w.leases.updateMany).toHaveBeenCalledTimes(1);
  });

  it.each(refusals(REVOKE))(
    'OWNER-GRANT-001 FR-013 AS-OG1: %s is answered not found with no effect',
    async (_name, { grants, revocations, signed }) => {
      const w = world(grants, revocations);
      app = await boot(w.prisma, signed);
      const res = await revoke();
      expect(res.status).toBe(404);
      expect(w.leases.updateMany).not.toHaveBeenCalled();
    },
  );
});
