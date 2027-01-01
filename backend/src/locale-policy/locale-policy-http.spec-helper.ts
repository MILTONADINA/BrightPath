/**
 * HTTP harness over the whole migration chain: the real lifecycle module (or
 * any module given), its guards, the real second-factor read and the real
 * IdempotencyInterceptor. Only the identity step is a stand-in.
 */
import { ExecutionContext, INestApplication, type Type } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import { createHash, randomUUID } from 'node:crypto';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { prismaStub } from '../grades/prisma-stub.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { startLifecycleDatabase } from './locale-policy-pglite.spec-helper';

export async function httpWorld(
  module: Type,
  configure: (b: TestingModuleBuilder) => TestingModuleBuilder = (b) => b,
) {
  const db = await startLifecycleDatabase();
  const prisma = await prismaStub(db.prisma);
  const session: { user: Record<string, unknown> } = { user: {} };
  const builder = Test.createTestingModule({ imports: [module] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true });
  const compiled = await configure(builder).compile();
  const app: INestApplication = compiled.createNestApplication();
  app.useGlobalGuards({
    canActivate: (context: ExecutionContext) => {
      context.switchToHttp().getRequest<{ user: object }>().user = {
        ...session.user,
      };
      return true;
    },
  });
  app.useGlobalPipes(new BrightPathValidationPipe());
  app.useGlobalInterceptors(
    new IdempotencyInterceptor(prisma, new Reflector()),
  );
  await app.init();

  /** The live elevation row of one provider session. */
  async function prove(personId: string, sessionId: string) {
    await db.sql(
      `INSERT INTO public.bff_session_principals (user_id, epoch)
       VALUES ($1, 1) ON CONFLICT (user_id) DO NOTHING`,
      [personId],
    );
    await db.sql('SET session_replication_role = replica');
    await db.sql(
      `INSERT INTO public.auth_mfa_elevations
         (subject_user_id, provider_session_id, factor_id, principal_epoch, elevated_at)
       VALUES ($1, $2, 'factor-1', 1, clock_timestamp())`,
      [personId, sessionId],
    );
    await db.sql('SET session_replication_role = DEFAULT');
  }

  /** A tenant-less person with one stored platform-operator grant. */
  async function operator() {
    const id = randomUUID();
    await db.sql('SET session_replication_role = replica');
    await db.sql(
      `INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [id, `${id}@example.invalid`],
    );
    await db.sql(
      `INSERT INTO public.profiles (id, status, email) VALUES ($1, 'active', $2)
       ON CONFLICT (id) DO UPDATE SET status = 'active', tenant_id = NULL`,
      [id, `${id}@example.invalid`],
    );
    await db.sql('SET session_replication_role = DEFAULT');
    const digest = createHash('sha256').update(id).digest('hex');
    await db.prisma.access_grants.create({
      data: {
        principal_id: id,
        scope_kind: 'PLATFORM',
        role: 'platform_operator',
        operations: ['platform.tenant.provision'],
        mfa_condition: 'REQUIRED',
        effective_from: new Date(Date.now() - 3_600_000),
        status: 'ACTIVE',
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: digest,
        grant_key: digest,
      },
    });
    await prove(id, `session-${id}`);
    return id;
  }

  const revoke = (personId: string) =>
    db.sql(
      `UPDATE public.access_grants SET status = 'REVOKED' WHERE principal_id = $1`,
      [personId],
    );
  const unprove = (personId: string) =>
    db.sql(
      `UPDATE public.auth_mfa_elevations SET revoked_at = clock_timestamp()
        WHERE subject_user_id = $1`,
      [personId],
    );

  return {
    db,
    prisma,
    app,
    operator,
    prove,
    revoke,
    unprove,
    /** Signs the next requests as this person in their proven session. */
    as(sub: string, extra: Record<string, unknown> = {}) {
      session.user = { sub, sessionId: `session-${sub}`, ...extra };
    },
    http: () => request(app.getHttpServer() as never),
    async stop() {
      await app.close();
      await db.stop();
    },
  };
}

export type HttpWorld = Awaited<ReturnType<typeof httpWorld>>;
