import { Global, type INestApplication, Module } from '@nestjs/common';
import type { Server } from 'node:http';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  ADMIN,
  OTHER,
  SCHOOL,
  TENANT,
  END,
  type world,
} from '../../approver-grants/approver-grants.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { SchoolCapabilityGrantsModule } from '../../school-capability-grants/school-capability-grants.module';
import { BffHttpPolicy } from '../bff-http-policy.helper';
import { BffRequestIntakeGuard } from '../bff-request-intake.guard';
import { SupabaseGuard } from '../supabase.guard';
import { WEB_CEREMONIES_RUNTIME } from '../web-ceremonies/web-ceremonies.token';
import { PurposeElevationVerifier } from '../web-credentials/purpose-elevation.helper';
import { MfaBindingStore } from '../web-ceremonies/mfa-binding.store';
import { SessionElevationStore } from '../web-credentials/session-elevation.store';
import type { MemoryDutyRuleRepository } from './duty-rules.spec-helper';

/** Carry only published school pairs into the grant store's SQL read. */
export async function issueConflictingGrant(
  data: ReturnType<typeof world>,
  repo: MemoryDutyRuleRepository,
) {
  const policy = { sessionHandle: () => 'handle', assertRequest: jest.fn() };
  const clock = data.db.$queryRaw.getMockImplementation();
  Object.assign(data.db, {
    $queryRaw: (query: Parameters<typeof data.db.$queryRaw>[0]) => {
      if (
        Array.isArray(query) &&
        query.join('').includes('access_duty_school_rule_publications')
      ) {
        return repo.publications.map((p) => ({
          pairs: repo.drafts.find((d) => d.id === p.draft_id)?.pairs,
        }));
      }
      return clock?.(query);
    },
    mfa_factor_bindings: {
      findMany: () => [{ provider_factor_id: 'factor', factor_version: 1 }],
    },
    session_elevations: {
      findFirst: () => ({
        id: 'proof',
        tenant_id: TENANT,
        user_id: ADMIN,
        session_id: 'session',
        session_generation: 1,
        purpose: 'ROLE_GRANT',
        factor_id: 'factor',
        factor_version: 1,
        granted_at: new Date(Date.now() - 1000),
        expires_at: END,
        revoked_at: null,
      }),
    },
  });
  data.seed({
    principal_id: OTHER,
    role: null,
    operations: ['payroll.prepare'],
  });
  const runtime = {
    context: {
      policy,
      crypto: { digestHandle: () => 'digest' },
      store: {
        load: () => ({
          binding: {
            userId: ADMIN,
            tenantId: TENANT,
            sessionId: 'session',
            generation: 1,
          },
        }),
      },
    },
    purposeElevation: new PurposeElevationVerifier({
      bindings: new MfaBindingStore(data.prisma),
      elevations: new SessionElevationStore(data.prisma),
    }),
  };
  @Global()
  @Module({
    providers: [{ provide: WEB_CEREMONIES_RUNTIME, useValue: runtime }],
    exports: [WEB_CEREMONIES_RUNTIME],
  })
  class CeremonyModule {}
  const moduleRef = await Test.createTestingModule({
    imports: [CeremonyModule, SchoolCapabilityGrantsModule],
    providers: [{ provide: BffHttpPolicy, useValue: policy }],
  })
    .overrideProvider(PrismaService)
    .useValue(data.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<Server>>();
  app.useGlobalGuards(
    new BffRequestIntakeGuard(moduleRef.get(BffHttpPolicy), {
      authenticate: jest
        .fn()
        .mockResolvedValue({ sub: ADMIN, userId: ADMIN, tenant_id: TENANT }),
    }),
  );
  await app.init();
  try {
    const response = await request(app.getHttpServer())
      .post(`/access/schools/${SCHOOL}/capabilities`)
      .set('Idempotency-Key', randomUUID())
      .send({
        capability: 'assignment.grade',
        person_id: OTHER,
        intent_id: randomUUID(),
        effective_to: END.toISOString(),
        reason: 'Mark assignments',
      });
    expect(response.body).toMatchObject({ code: 'ACCESS.GRANT.DUTY_CONFLICT' });
    expect(response.status).toBe(409);
  } finally {
    await app.close();
  }
}
