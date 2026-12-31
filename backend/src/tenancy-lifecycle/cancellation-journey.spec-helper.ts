import type { Server } from 'node:http';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import {
  memoryRosterMark,
  rosterFixture,
} from '../auth/role-grants/authority-source.spec-helper';
import { provisioningWorld } from '../auth/role-grants/testing/provisioned-owner.spec-helper';
import { issuePlatformGrant } from '../auth/role-grants/platform-grant-issue.helper';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import { RoleGrantTenancyLifecycleGrants } from '../auth/role-grants/role-grant-module-adapters';
import { PrismaTenantOwnerRecords } from '../auth/role-grants/tenant-owner-records.store';
import {
  providerSubject,
  signUp,
  startWholeChain,
} from '../auth/role-grants/testing/tenant-owner.spec-helper';
import { PurposeElevationInterceptor } from '../auth/web-credentials/purpose-elevation.interceptor';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { PurposeElevationVerifier } from '../auth/web-credentials/purpose-elevation.helper';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { CancellationTermsController } from './cancellation-terms.controller';
import { CancellationTermsService } from './cancellation-terms.service';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';
import { TenantCancellationController } from './tenant-cancellation.controller';
import { UnconfiguredTenantBillingStop } from './tenant-cancellation.helper';
import { TenantCancellationService } from './tenant-cancellation.service';

export async function journey() {
  const db = await startWholeChain();
  const { prisma } = db;
  const { founder, tenantId } = await signUp(prisma);
  const { operator: drafter } = await provisioningWorld(prisma);
  const { id: publisher, email } = await providerSubject(prisma);
  await prisma.profiles.create({
    data: {
      id: publisher,
      email,
      full_name: 'Fixture Person',
      status: 'active',
    },
  });
  await issuePlatformGrant(
    prisma,
    { principalId: drafter, impersonated: false, aal2: true },
    { principal_id: publisher, intent_id: publisher, reason: 'Terms review' },
  );
  const session = {
    person: founder,
    fresh: true,
    ended: false,
    bff: false,
    support: false,
  };
  const owners = new PrismaTenantOwnerRecords(prisma);
  const issuedAt = new Date(Date.now() - 60000);
  const expiresAt = new Date(Date.now() + 60000);
  const roster = rosterFixture({
    issuedAt,
    expiresAt,
    rawEntries: [drafter, publisher].map((person_id) => ({
      person_id,
      capabilities: [
        'saas.cancellation_terms.draft',
        'saas.cancellation_terms.publish',
      ],
      effective_from: issuedAt.toISOString(),
      expires_at: expiresAt.toISOString(),
      revoked: false,
    })),
  });
  const resolver = new AuthoritySourceResolver(
    prisma,
    undefined,
    {
      ownerOf: (id) =>
        session.ended ? Promise.resolve(null) : owners.ownerOf(id),
    },
    {
      latestStepUp: (personId, tenant, capability) =>
        Promise.resolve(
          session.fresh
            ? {
                personId,
                tenantId: tenant,
                capability,
                factor: 'TOTP',
                verifiedAt: new Date(Date.now() - 1000),
                expiresAt: new Date(Date.now() + 60000),
              }
            : null,
        ),
    },
    { current: () => Promise.resolve(roster.current()) },
    memoryRosterMark(),
  );
  const authority = new TenancyLifecycleAuthority(
    new RoleGrantTenancyLifecycleGrants({} as never, resolver),
    { hasFreshElevation: () => Promise.resolve(session.fresh) },
  );
  const mod = await Test.createTestingModule({
    controllers: [CancellationTermsController, TenantCancellationController],
    providers: [
      {
        provide: CancellationTermsService,
        useValue: new CancellationTermsService(prisma),
      },
      {
        provide: TenantCancellationService,
        useValue: new TenantCancellationService(
          prisma,
          new UnconfiguredTenantBillingStop(),
        ),
      },
      PurposeElevationInterceptor,
      {
        provide: WEB_CEREMONIES_RUNTIME,
        useValue: {
          context: {
            policy: { sessionHandle: () => 'handle' },
            crypto: { digestHandle: () => 'digest' },
            store: {
              load: () =>
                Promise.resolve({
                  binding: {
                    userId: session.person,
                    tenantId: null,
                    sessionId: 'session',
                    generation: 1,
                  },
                }),
            },
          },
          purposeElevation: new PurposeElevationVerifier({
            platformOperator: (id) => holdsLivePlatformOperator(prisma, id),
            bindings: {
              active: jest
                .fn()
                .mockResolvedValue([
                  { providerFactorId: 'factor', factorVersion: 1 },
                ]),
            },
            elevations: {
              decide: jest
                .fn()
                .mockImplementation(() =>
                  Promise.resolve({ elevated: session.fresh }),
                ),
            },
          }),
        },
      },
      { provide: PrismaService, useValue: prisma },
      { provide: TenancyLifecycleAuthority, useValue: authority },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(ctx: ExecutionContext) {
        Object.assign(ctx.switchToHttp().getRequest(), {
          bff: session.bff,
          user: {
            sub: session.person,
            userId: session.person,
            tenant_id: session.person === founder ? tenantId : null,
            ...(session.support ? { actorSub: drafter } : {}),
          },
        });
        return true;
      },
    })
    .compile();
  const app = mod.createNestApplication<INestApplication<Server>>();
  app.useGlobalPipes(new BrightPathValidationPipe());
  app.useGlobalInterceptors(
    mod.get(PurposeElevationInterceptor),
    new IdempotencyInterceptor(prisma),
  );
  await app.init();
  const client = request(app.getHttpServer());
  const subscription = await prisma.tenant_subscription.upsert({
    where: { tenant_id: tenantId },
    create: { tenant_id: tenantId, status: 'active' },
    update: { status: 'active' },
  });
  const path = `/platform/tenants/${tenantId}/cancellations`;
  const cancel = (intent_id: string) =>
    client
      .post(path)
      .send({
        subscription_id: subscription.id,
        policy_version: 1,
        intent_id,
        reason: 'Closing school',
        requested_effective_at: new Date().toISOString(),
      })
      .expect(201);
  const close = async () => {
    await app.close();
    await db.stop();
  };
  return {
    client,
    session,
    prisma,
    tenantId,
    path,
    cancel,
    drafter,
    publisher,
    founder,
    close,
  };
}
