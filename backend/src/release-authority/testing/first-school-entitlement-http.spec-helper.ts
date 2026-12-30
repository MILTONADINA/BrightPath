/** Synthetic authority and stores; production admission and domain services stay real. */
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
import { BffRequestIntakeGuard } from '../../auth/bff-request-intake.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { RoleGrantResolver } from '../../auth/role-grants/role-grant.resolver';
import { RoleGrantTenancyLifecycleGrants } from '../../auth/role-grants/role-grant-module-adapters';
import { WEB_CEREMONIES_RUNTIME } from '../../auth/web-ceremonies/web-ceremonies.runtime';
import { PurposeElevationVerifier } from '../../auth/web-credentials/purpose-elevation.helper';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { asPrisma } from '../../common/testing/prisma-double.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { discoverReleaseControllers } from '../../release-catalogue/adr007-release-inventory.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { SubscriptionCacheService } from '../../subscriptions/subscription-cache.service';
import { ActivationOffersService } from '../../tenancy-lifecycle/activation-offers.service';
import { UnconfiguredCollectionEvidence } from '../../tenancy-lifecycle/collection-evidence.port';
import { SubscriptionActivationService } from '../../tenancy-lifecycle/subscription-activation.service';
import { TenantSubscriptionTermsController } from '../../tenancy-lifecycle/tenant-subscription-terms.controller';
import { TenantTrialService } from '../../tenancy-lifecycle/tenant-trial.service';
import { TenancyLifecycleAuthority } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { SessionElevationTenancyLifecycleStepUp } from '../../tenancy-lifecycle/session-elevation-step-up.adapter';
import {
  makeOfferDb,
  offerRow,
  presented,
} from '../../tenancy-lifecycle/testing/offer-db.fixture';
import {
  BOOT_POLICY_V2_SCHEMA,
  CONTROL_PLANE_V2_OPERATIONS,
} from '../boot-policy-v2.helper';
import {
  BOOT_POLICY_V3_SCHEMA,
  CONTROL_PLANE_V3_OPERATIONS,
} from '../boot-policy-v3.helper';
import {
  BOOT_POLICY_V4_SCHEMA,
  CONTROL_PLANE_V4_OPERATIONS,
  COHORT_CHANGE_ROUTE_ID,
} from '../boot-policy-v4.helper';
import { sha256Digest } from '../release-authority-canonical.helper';
import { verifyInstalledBootPolicy } from '../installed-boot-policy.helper';
import { buildExecutionRegistry } from '../release-authority-execution-registry.helper';
import { ReleaseAuthorityFenceInterceptor } from '../release-authority-fence.interceptor';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
} from '../release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../release-authority-gate.service';
import { ReleaseAuthorityStore } from '../release-authority-store.service';
import { deploymentTargetKey } from '../release-authority.types';
import {
  controlPlaneHttpAuthority,
  controlPlaneHttpSession,
} from './control-plane-http.fixtures';
import { scheduledObservation } from './scheduled-admission.spec-helper';

export const ACTIVATION_OPERATIONS = [
  'backend:POST /api/v1/platform/tenants/:tenantId/subscriptions',
  'backend:GET /api/v1/platform/tenants/:tenantId/activation-offers',
];

export async function firstSchoolEntitlementHttpFixture() {
  const authority = controlPlaneHttpAuthority();
  const session = controlPlaneHttpSession();
  const offer = offerRow();
  const db = makeOfferDb([offer]);
  const prisma = asPrisma({
    ...session.db,
    ...db.tx,
    $transaction: db.prisma.$transaction,
  });
  const policyBase = {
    ...authority.v1,
    runtime: {
      profile_contract_digest: sha256Digest('p10-profile-contract'),
      bootstrap_baseline_digest: sha256Digest('p10-bootstrap-baseline'),
      bootstrap_contract_digest: sha256Digest('p10-bootstrap-contract'),
    },
  };
  const observation = scheduledObservation();
  const ids = new Set([
    ...observation.catalogue_ids,
    COHORT_CHANGE_ROUTE_ID,
    ...ACTIVATION_OPERATIONS,
  ]);
  authority.boot.observation = { ...observation, catalogue_ids: ids };
  authority.boot.catalogue = { ...authority.boot.catalogue!, ids };
  const setVersion = (version: 2 | 3 | 4) => {
    authority.boot.policy_bytes = JSON.stringify({
      ...policyBase,
      schema:
        version === 4
          ? BOOT_POLICY_V4_SCHEMA
          : version === 3
            ? BOOT_POLICY_V3_SCHEMA
            : BOOT_POLICY_V2_SCHEMA,
      control_plane_operations:
        version === 4
          ? CONTROL_PLANE_V4_OPERATIONS
          : version === 3
            ? CONTROL_PLANE_V3_OPERATIONS
            : CONTROL_PLANE_V2_OPERATIONS,
    });
    authority.boot.anchor_digest = sha256Digest(authority.boot.policy_bytes);
    expect(
      verifyInstalledBootPolicy(
        authority.boot.policy_bytes,
        authority.boot.anchor_digest,
        authority.boot.observation,
      ),
    ).toMatchObject({ ok: true });
  };
  setVersion(4);
  authority.setEnabled([...ACTIVATION_OPERATIONS]);
  authority.boot.execution = buildExecutionRegistry(
    RELEASE_CATALOGUE_ENTRIES,
    discoverReleaseControllers([TenantSubscriptionTermsController]),
    deploymentTargetKey(authority.boot.target!),
  );
  let elevated = true;
  const purposeElevation = new PurposeElevationVerifier({
    platformOperator: () =>
      Promise.resolve(session.access_grants.rows[0].status === 'ACTIVE'),
    bindings: {
      active: () =>
        Promise.resolve([
          {
            id: 'factor-1',
            userId: session.snapshot.subjectId,
            providerFactorId: 'factor-1',
            status: 'ACTIVE',
            factorVersion: 1,
            enrolmentSessionId: null,
            enrolmentGeneration: null,
            enrolmentHandleDigest: null,
            enrolmentTenantId: null,
            replacesBindingId: null,
            lastVerifiedStep: null,
            pendingExpiresAt: null,
          },
        ]),
    },
    elevations: {
      decide: () =>
        Promise.resolve(
          elevated
            ? { elevated: true, reason: 'ELEVATED' }
            : { elevated: false, reason: 'NONE' },
        ),
    },
  });
  const runtime = {
    context: {
      policy: session.policy,
      store: session.store,
      crypto: session.crypto,
    },
    purposeElevation,
  };
  const activation = new SubscriptionActivationService(
    prisma,
    new UnconfiguredCollectionEvidence(),
  );
  const module = await Test.createTestingModule({
    controllers: [TenantSubscriptionTermsController],
    providers: [
      { provide: PrismaService, useValue: prisma },
      { provide: SubscriptionActivationService, useValue: activation },
      {
        provide: ActivationOffersService,
        useValue: new ActivationOffersService(prisma),
      },
      { provide: TenantTrialService, useValue: {} },
      {
        provide: SubscriptionCacheService,
        useValue: { invalidateTenantCache: jest.fn() },
      },
      {
        provide: TenancyLifecycleAuthority,
        useValue: new TenancyLifecycleAuthority(
          new RoleGrantTenancyLifecycleGrants(new RoleGrantResolver(prisma)),
          new SessionElevationTenancyLifecycleStepUp(runtime),
        ),
      },
      { provide: WEB_CEREMONIES_RUNTIME, useValue: runtime },
      { provide: ReleaseAuthorityStore, useValue: authority.store },
      { provide: RELEASE_AUTHORITY_BOOT, useValue: authority.boot },
      ReleaseAuthorityGate,
      { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      {
        provide: APP_GUARD,
        useValue: new BffRequestIntakeGuard(
          session.policy,
          session.authenticator,
        ),
      },
      { provide: APP_INTERCEPTOR, useClass: ReleaseAuthorityFenceInterceptor },
      SupabaseGuard,
      RolesGuard,
    ],
  }).compile();
  const app = module.createNestApplication({ logger: false });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return {
    app,
    authority,
    session,
    db: {
      terms: db.terms,
      subscriptions: db.subscriptions,
      audits: db.audits,
      tenants: db.tenants,
    },
    body: presented(offer),
    setVersion,
    setElevated: (value: boolean) => {
      elevated = value;
    },
  };
}
