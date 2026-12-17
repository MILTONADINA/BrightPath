import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { PlatformAdministratorInvitationsController } from './platform-administrator-invitations.controller';
import { PurposeElevationVerifier } from '../auth/web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import { provisioningElevationFixture } from '../domain-persistence/tenant-provisioning-elevation.spec-helper';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { createHash } from 'node:crypto';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PurposeElevationGuard } from '../auth/web-credentials/purpose-elevation.guard';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.token';
import { PrismaService } from '../prisma/prisma.service';
import { PlatformInvitationGate } from './platform-administrator-invitations.controller';
import { IdentityInvitationsService } from './identity-invitations.service';
import type { Request, Response, NextFunction } from 'express';

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: () => true,
}));
const operation = 'identity.platform_administrator.invitation_issue';
const body = {
  intent_id: 'intent-1',
  leaf_school_id: 'school-1',
  contact_email: 'invitee@example.org',
};
const tenantId = '00000000-0000-4000-8000-000000000001';
const digest = (value: unknown) =>
  `sha256:${createHash('sha256').update(JSON.stringify(value)).digest('hex')}`;
const binding = {
  idempotencyKey: digest([operation, body.intent_id]),
  evidenceDigest: digest({ operation, tenant_id: tenantId, ...body }),
};
async function fixture() {
  const db = provisioningElevationFixture('operator-1');
  const prisma = asPrisma({
    ...db,
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(db),
  });
  const store = new SessionElevationStore(prisma);
  const now = Date.now();
  const ctx = {
    tenantId: null,
    userId: 'operator-1',
    sessionId: db.use.sessionId,
    generation: 1,
    role: 'authenticated',
    handleDigest: 'digest-1',
  };
  await store.grant(
    { ...ctx, sessionGeneration: ctx.generation },
    'PLATFORM_ROLE_GRANT',
    { id: 'factor', version: 1 },
    'PASSWORD_TOTP',
    now,
    binding,
  );
  Object.assign(db.session_elevations.rows[0], {
    revoked_at: null,
    consumed_at: null,
  });
  const verifier = new PurposeElevationVerifier({
    elevations: store,
    consumeInvitation: (request, approved, nowMs) =>
      store.consumeInvitation(request, approved, nowMs),
    bindings: {
      active: async () => [{ providerFactorId: 'factor', factorVersion: 1 }],
    } as never,
    platformOperator: async () => true,
    now: () => now + 1,
  });
  const runtime = {
    context: {
      policy: { sessionHandle: () => 'handle-1' },
      store: { load: async () => ({ binding: { ...ctx, generation: 1 } }) },
      crypto: { digestHandle: () => 'digest-1' },
    },
    purposeElevation: verifier,
  };
  const guard = new RecentReauthGuard(prisma, runtime as never);
  const request = (change: object = {}) =>
    new ExecutionContextHost(
      [
        {
          params: { tenantId },
          body: { ...body, ...change },
          user: { sub: ctx.userId, userId: ctx.userId, role: ctx.role },
        },
      ],
      PlatformAdministratorInvitationsController,
      PlatformAdministratorInvitationsController.prototype.issue,
    );
  return { db, guard, request, verifier, ctx, runtime, prisma };
}

describe('SEC-128 invitation-bound authority', () => {
  it('refuses invitation-bound proof for an unrelated platform role grant', async () => {
    const f = await fixture();
    expect(await f.verifier.isElevated(f.ctx, 'PLATFORM_ROLE_GRANT')).toBe(
      false,
    );
  });
  it('refuses a substituted invitee before the service path', async () => {
    const f = await fixture();
    await expect(
      f.guard.canActivate(f.request({ contact_email: 'other@example.org' })),
    ).rejects.toMatchObject({ code: 'AUTH.ELEVATION.REQUIRED' });
  });
  it('refuses replay of a consumed proof', async () => {
    const f = await fixture();
    expect(await f.guard.canActivate(f.request())).toBe(true);
    await expect(f.guard.canActivate(f.request())).rejects.toMatchObject({
      code: 'AUTH.ELEVATION.REQUIRED',
    });
  });
  it('accepts the exact bound request once and records consumption', async () => {
    const f = await fixture();
    expect(await f.guard.canActivate(f.request())).toBe(true);
    expect(f.db.session_elevations.rows[0].consumed_at).toBeInstanceOf(Date);
    expect(f.db.session_elevations.rows[0].revoked_at).toBeInstanceOf(Date);
  });
  it.each([
    { intent_id: 'intent-2' },
    { leaf_school_id: 'school-2' },
    { role: 'platform_operator' },
  ])('refuses substituted invitation authority %j', async (change) => {
    const f = await fixture();
    await expect(f.guard.canActivate(f.request(change))).rejects.toMatchObject({
      code: 'AUTH.ELEVATION.REQUIRED',
    });
    expect(f.db.session_elevations.rows[0].consumed_at).toBeNull();
  });
  it('HTTP real global and route guards allow the issuing service once, never substitution or replay', async () => {
    const f = await fixture();
    const issue = jest.fn(async () => ({
      id: 'invitation-1',
      state: 'pending',
      version: 1,
      expires_at: new Date().toISOString(),
      link_shown: false,
    }));
    const module = await Test.createTestingModule({
      controllers: [PlatformAdministratorInvitationsController],
      providers: [
        { provide: PrismaService, useValue: f.prisma },
        { provide: WEB_CEREMONIES_RUNTIME, useValue: f.runtime },
        {
          provide: IdentityInvitationsService,
          useValue: { issuePlatformAdministrator: issue },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PlatformInvitationGate)
      .useValue({ canActivate: () => true })
      .compile();
    const app = module.createNestApplication({ logger: false });
    app.useGlobalGuards(new PurposeElevationGuard(f.runtime as never));
    app.use((req: Request, _res: Response, next: NextFunction) => {
      Object.assign(req, {
        user: { sub: f.ctx.userId, userId: f.ctx.userId, role: f.ctx.role },
      });
      next();
    });
    await app.init();
    try {
      const path = `/platform/tenants/${tenantId}/administrator-invitations`;
      await request(app.getHttpServer())
        .post(path)
        .send({ ...body, contact_email: 'other@example.org' })
        .expect(403);
      expect(issue).not.toHaveBeenCalled();
      await request(app.getHttpServer()).post(path).send(body).expect(201);
      expect(issue).toHaveBeenCalledTimes(1);
      await request(app.getHttpServer()).post(path).send(body).expect(403);
      expect(issue).toHaveBeenCalledTimes(1);
    } finally {
      await app.close();
    }
  });
});
