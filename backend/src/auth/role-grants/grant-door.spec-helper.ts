/**
 * Feature 30 FR-086: a school administrator issues a named grant through the
 * real grant door (controller, service and the locked writing transaction),
 * over the in-memory world. Only authentication, the step-up ceremony and the
 * database are stood in.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { PrismaService } from '../../prisma/prisma.service';
import { SchoolCapabilityGrantsModule } from '../../school-capability-grants/school-capability-grants.module';
import * as bff from '../bff-request-intake.guard';
import { RecentReauthGuard } from '../recent-reauth.guard';
import { SupabaseGuard } from '../supabase.guard';
import * as ceremony from '../web-ceremonies/ceremony-context.helper';
import { WEB_CEREMONIES_RUNTIME } from '../web-ceremonies/web-ceremonies.token';
import { ROLE_CAPABILITIES } from './first-school-role.catalogue';
import {
  PERSON,
  SCHOOL,
  TENANT,
  type GrantWorld,
} from './named-grant-route.spec-helper';

export const GRANTING_ADMIN = '30000000-0000-4000-8000-0000000000a1';
const STEP_UP_SESSION = 'admin-step-up';

/** What the database answers the raw reads these routes make. */
export function rawReads(options: {
  factor?: boolean;
  barred?: (values: unknown[]) => boolean;
}) {
  return (query: unknown, ...tagged: unknown[]) => {
    const parts = query as { strings?: string[]; values?: unknown[] };
    const text = (parts.strings ?? (query as string[])).join('?');
    const values = parts.values ?? tagged;
    // No duty rule version is published.
    if (text.includes('access_duty_')) return Promise.resolve([]);
    if (text.includes('AS epoch_ms'))
      return Promise.resolve([
        { epoch_ms: Date.now(), isolation: 'read committed' },
      ]);
    if (text.includes('bp_guardian_barred'))
      return Promise.resolve([
        { guardian_hold: options.barred?.(values) === true },
      ]);
    const factor = options.factor !== false;
    return Promise.resolve([
      {
        factor_id: factor ? 'f' : null,
        elevated_at: factor ? new Date() : null,
        principal_epoch: factor ? 0 : null,
        has_verified_factor: true,
      },
    ]);
  };
}

/** Issues `capability` to PERSON at SCHOOL and returns the new grant id. */
export async function grantThroughDoor(
  world: GrantWorld,
  capability: string,
): Promise<string> {
  world.rows('profiles').push({
    id: GRANTING_ADMIN,
    tenant_id: TENANT,
    status: 'active',
    archived_at: null,
  });
  world.grant({
    principal_id: GRANTING_ADMIN,
    role: 'school_administrator',
    operations: [...ROLE_CAPABILITIES.school_administrator],
  });
  world.rows('session_elevations').push({
    id: randomUUID(),
    tenant_id: TENANT,
    user_id: GRANTING_ADMIN,
    session_id: STEP_UP_SESSION,
    purpose: 'ROLE_GRANT',
    revoked_at: null,
    granted_at: new Date(),
  });
  world.db.$queryRaw = rawReads({});
  const spies = [
    jest.spyOn(bff, 'hasValidatedBffPrincipal').mockReturnValue(true),
    jest
      .spyOn(ceremony, 'resolveCeremonyContext')
      .mockResolvedValue({ sessionId: STEP_UP_SESSION } as never),
  ];
  class Ceremonies {}
  const module = await Test.createTestingModule({
    imports: [
      {
        module: Ceremonies,
        global: true,
        providers: [
          { provide: WEB_CEREMONIES_RUNTIME, useValue: { context: {} } },
        ],
        exports: [WEB_CEREMONIES_RUNTIME],
      },
      SchoolCapabilityGrantsModule,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(world.db)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: GRANTING_ADMIN,
          tenant_id: TENANT,
          sessionId: 'provider-session',
        };
        return true;
      },
    })
    .overrideGuard(RecentReauthGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app: INestApplication = module.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  try {
    const res = await request(
      app.getHttpServer() as Parameters<typeof request>[0],
    )
      .post(`/access/schools/${SCHOOL}/capabilities`)
      .set('Idempotency-Key', randomUUID())
      .send({
        intent_id: randomUUID(),
        capability,
        person_id: PERSON,
        effective_to: new Date(Date.now() + 30 * 86_400_000).toISOString(),
        reason: 'Appointed by the head of school',
      });
    if (res.status !== 201)
      throw new Error(`grant door: ${res.status} ${JSON.stringify(res.body)}`);
    return (res.body as { id: string }).id;
  } finally {
    await app.close();
    spies.forEach((spy) => spy.mockRestore());
  }
}
