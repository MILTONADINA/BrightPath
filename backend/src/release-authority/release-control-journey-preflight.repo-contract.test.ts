/**
 * PREREQ-004 journey discovery BEFORE runtime changes. This is a refusal
 * preflight, not the E positive journey: the real production boot loader,
 * practice generator, durable installation/profile stores (PGlite), release
 * guards and shipped controllers run. No authenticator/ceremony/domain success
 * is substituted: their runtime/service providers are deliberately absent, and
 * spies prove the release gate refuses before any of them runs.
 * Gate [84] discovers *.repo-contract.test.ts on the host.
 * Spec clauses: INV-AUTHZ-043 (signed-profile admission), INV-AUTHZ-110.
 */
import type { INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { BffWebSessionController } from '../auth/bff-web-session.controller';
import { BFF_WEB_SESSION_RUNTIME } from '../auth/bff-web-session.runtime';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BffMfaChallengeController } from '../auth/web-ceremonies/bff-mfa-challenge.controller';
import { ElevationCeremonyController } from '../auth/web-ceremonies/elevation-ceremony.controller';
import { ElevationProofCeremony } from '../auth/web-ceremonies/elevation-proof.helper';
import { WebSessionMfaCeremonyController } from '../auth/web-ceremonies/mfa-ceremony.controller';
import { RecoveryCeremonyController } from '../auth/web-ceremonies/recovery-ceremony.controller';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { AbuseBudgetService } from '../common/abuse-budget/abuse-budget.service';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { TenantPlatformLifecycleController } from '../domain-persistence/tenant-platform-lifecycle.controller';
import { TenantProvisioningService } from '../domain-persistence/tenant-provisioning.service';
import { TenantLifecycleService } from '../domain-persistence/tenant-lifecycle.service';
import { IdentityInvitationsController } from '../identity/identity-invitations.controller';
import { IdentityInvitationsService } from '../identity/identity-invitations.service';
import { PlatformAdministratorInvitationsController } from '../identity/platform-administrator-invitations.controller';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { bootReleaseAuthority } from './release-authority-boot.provider';
import { ReleaseAuthorityBootInstallationStore } from './release-authority-boot-installation.service';
import { ReleaseAuthorityControlController } from './release-authority-control.controller';
import { ReleaseAuthorityControlService } from './release-authority-control.service';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { releaseControlRuntimeRefusal } from './release-control-runtime-admission.helper';
import { generatePractice } from './testing/practice-generated-root.fixtures';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from './testing/release-authority-pglite.fixtures';

const TENANT = '20000000-0000-4000-8000-00000000000a';
const INTENT = '20000000-0000-4000-8000-0000000000b1';
const JOURNEY = [
  ['POST', '/auth/web-session/login', 'operator-sign-in', 503],
  ['GET', '/auth/web-session/status', 'session-status', 503],
  ['POST', '/auth/web-session/refresh', 'session-refresh', 503],
  ['POST', '/auth/web-session/logout', 'session-logout', 503],
  ['GET', '/auth/web-session/mfa/factors', 'mfa-factors', 503],
  ['POST', '/auth/web-session/mfa/enroll', 'mfa-enrolment', 503],
  ['POST', '/auth/web-session/mfa/replace', 'mfa-replacement', 503],
  ['POST', '/auth/web-session/mfa/challenge', 'mfa-challenge', 503],
  ['POST', '/auth/web-session/mfa/verify', 'mfa-verify', 503],
  ['POST', '/auth/web-session/elevate', 'release-step-up', 503],
  ['POST', '/auth/web-session/elevate', 'lifecycle-step-up', 503],
  [
    'POST',
    '/release-authority/manifests/admit-artifact',
    'admit-artifact',
    503,
  ],
  ['POST', '/release-authority/manifests/admit-profile', 'admit-profile', 503],
  ['POST', '/release-authority/manifests/transitions', 'first-widening', 503],
  ['POST', '/release-authority/manifests/recover', 'recover', 503],
  ['GET', `/release-authority/intents/${INTENT}`, 'lookup', 503],
  ['POST', '/platform/tenants/provision', 'first-school', 503],
  ['GET', `/platform/tenants/provision/${INTENT}`, 'provision-status', 503],
  ['POST', `/platform/tenants/${TENANT}/archive`, 'tenant-archive', 503],
  ['POST', `/platform/tenants/${TENANT}/restore`, 'tenant-restore', 503],
  [
    'POST',
    `/platform/tenants/${TENANT}/administrator-invitations`,
    'first-admin-invitation',
    503,
  ],
  ['POST', '/auth/web-session/setup/complete', 'first-admin-setup', 503],
  ['POST', '/auth/web-session/recovery/start', 'password-recovery-start', 503],
  [
    'POST',
    '/auth/web-session/recovery/complete',
    'password-recovery-complete',
    503,
  ],
  ['POST', '/identity/invitations', 'school-invitation-issue', 503],
  [
    'POST',
    `/identity/invitations/${INTENT}/revoke`,
    'school-invitation-revoke',
    503,
  ],
  ['POST', '/identity/invitations/accept', 'first-admin-accept', 503],
  ['POST', '/auth/web-session/login', 'first-school-sign-in', 503],
] as const;

const saved = { ...process.env };
jest.setTimeout(120_000);

describe('PREREQ-004 full HTTP route preflight with verified practice boot and NO admitted profile', () => {
  let db: ReleaseAuthorityDb;
  let app: INestApplication;
  let snapshot: jest.SpyInstance;
  let auth: jest.SpyInstance;
  let provision: jest.SpyInstance;
  let admission: jest.SpyInstance;
  let elevation: jest.SpyInstance;
  let denial: jest.SpyInstance;

  beforeAll(async () => {
    const practice = generatePractice('practice-prereq-004-preflight');
    db = await startReleaseAuthorityDb();
    for (const name of [
      'VERCEL',
      'VERCEL_ENV',
      'RELEASE_BOOT_POLICY_FILE',
      'RELEASE_BOOT_POLICY_SHA256',
      'RELEASE_PROFILE_MANIFEST_FILE',
      'RELEASE_ENVIRONMENT_ID',
    ])
      delete process.env[name];
    Object.assign(process.env, practice.env);
    const boot = await bootReleaseAuthority(
      db.prisma,
      new ReleaseAuthorityBootInstallationStore(db.prisma),
      practice.env,
    );
    expect(boot.policy_bytes).not.toBeNull();
    expect(releaseControlRuntimeRefusal(boot, practice.env)).toBeNull();
    const store = new ReleaseAuthorityStore(db.prisma);
    const empty = await store.snapshot(practice.target_key);
    expect(empty.manifests).toEqual([]);
    const installed =
      await db.prisma.release_authority_boot_installations.findFirst({
        where: { target_key: practice.target_key },
      });
    expect(installed?.boot_policy_digest).toBe(practice.policy_digest);
    process.stdout.write(
      'PREREQ004_PREFLIGHT practice_boot_verified=true installation_recorded=true admitted_profiles=0\n',
    );
    snapshot = jest.spyOn(store, 'snapshot');
    auth = jest.spyOn(SupabaseGuard.prototype, 'canActivate');
    provision = jest.spyOn(TenantProvisioningService.prototype, 'provision');
    admission = jest.spyOn(
      ReleaseAuthorityControlService.prototype,
      'admitArtifact',
    );
    elevation = jest.spyOn(ElevationProofCeremony.prototype, 'elevate');
    const moduleRef = await Test.createTestingModule({
      controllers: [
        BffWebSessionController,
        BffMfaChallengeController,
        WebSessionMfaCeremonyController,
        ElevationCeremonyController,
        RecoveryCeremonyController,
        ReleaseAuthorityControlController,
        TenantPlatformLifecycleController,
        PlatformAdministratorInvitationsController,
        IdentityInvitationsController,
      ],
      providers: [
        Reflector,
        SupabaseGuard,
        { provide: PrismaService, useValue: db.prisma },
        { provide: BFF_WEB_SESSION_RUNTIME, useValue: null },
        { provide: WEB_CEREMONIES_RUNTIME, useValue: null },
        { provide: AbuseBudgetService, useValue: null },
        ...[
          TenantProvisioningService,
          TenantLifecycleService,
          ReleaseAuthorityControlService,
          IdentityInvitationsService,
        ].map((provide) => ({ provide, useValue: null })),
      ],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(new HttpExceptionFilter());
    const reflector = new Reflector();
    const gate = new ReleaseAuthorityGate(store, boot);
    denial = jest.spyOn(gate, 'deny');
    // Same order as AppModule: both release guards precede credential intake.
    const catalogue = new ReleaseCatalogueGateService(
      RELEASE_CATALOGUE_ENTRIES,
      new ReleaseCatalogueAdmissionService(
        db.prisma,
        practice.catalogue_digest,
      ),
    );
    const disabled = new ReleaseDisableStateService(db.prisma);
    app.useGlobalGuards(
      new ReleaseAdmissionGuard(reflector, undefined, undefined, gate),
      new ReleaseOperationGuard(reflector, disabled, catalogue),
    );
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    await db?.stop();
    jest.restoreAllMocks();
    process.env = saved;
  });

  it.each(JOURNEY)(
    '%s %s (%s) is refused before credential/domain execution',
    async (method, path, step, expected) => {
      snapshot.mockClear();
      denial.mockClear();
      const http = request(app.getHttpServer());
      const pending =
        method === 'GET'
          ? http.get(`/api/v1${path}`)
          : http.post(`/api/v1${path}`).send({
              purpose:
                step === 'lifecycle-step-up'
                  ? 'PLATFORM_TENANT_LIFECYCLE'
                  : 'PLATFORM_RELEASE_CONTROL',
            });
      const res = await pending;
      expect(res.status).toBe(expected);
      expect(res.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      expect(denial).toHaveBeenCalledWith('NOT_ENABLED');
      if (step === 'operator-sign-in' || step === 'first-school-sign-in')
        expect(snapshot).toHaveBeenCalledTimes(1);
      expect(auth).not.toHaveBeenCalled();
      expect(provision).not.toHaveBeenCalled();
      expect(admission).not.toHaveBeenCalled();
      expect(elevation).not.toHaveBeenCalled();
      process.stdout.write(
        `PREREQ004_HTTP step=${step} ${method} /api/v1${path} status=${res.status} code=${res.body.error.code} reason=${denial.mock.calls[0][0]}\n`,
      );
    },
  );
});
