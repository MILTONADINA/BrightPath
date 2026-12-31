/**
 * Feature 30 FR-061 / AS-R4-AC2: every cohort operator write needs a fresh
 * platform step-up of the acting session on top of the roster grant. Real
 * controllers, access service, grant adapter, source resolver, step-up adapter
 * and PurposeElevationVerifier.
 */
import { Logger } from '@nestjs/common';
import {
  COHORT_PROFILE_CAPABILITY_GRANTS,
  COHORT_PROFILE_STEP_UP,
} from '../../cohort-profiles/cohort-profiles-capability.port';
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import { OperatorDraftsController } from '../../cohort-profiles/operator-drafts.controller';
import { OperatorDraftsService } from '../../cohort-profiles/operator-drafts.service';
import { OpsSignalsController } from '../../cohort-profiles/ops-signals.controller';
import { OpsSignalsService } from '../../cohort-profiles/ops-signals.service';
import { ProfileBudgetsService } from '../../cohort-profiles/profile-budgets.service';
import { ProfileClaimsController } from '../../cohort-profiles/profile-claims.controller';
import { ProfileClaimsService } from '../../cohort-profiles/profile-claims.service';
import { ProfileEvidenceController } from '../../cohort-profiles/profile-evidence.controller';
import { ProfileLocaleAdmissionService } from '../../cohort-profiles/profile-locale-admission.service';
import { ReleaseControlReadService } from '../../cohort-profiles/release-control-read.service';
import { CohortProfileReleaseControlController } from '../../cohort-profiles/release-control.controller';
import { ReleaseManifestAdmissionService } from '../../cohort-profiles/release-manifest-admission.service';
import { ReleaseManifestTransitionService } from '../../cohort-profiles/release-manifest-transition.service';
import {
  budgetRecord,
  claimsCheck,
  localeEvidence,
  manifestAdmission,
  manifestDraft,
  manifestTransition,
  signalInventory,
} from '../../cohort-profiles/testing/operator-write.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { SessionElevationTenancyLifecycleStepUp } from '../../tenancy-lifecycle/session-elevation-step-up.adapter';
import { WEB_CEREMONIES_RUNTIME } from '../web-ceremonies/web-ceremonies.token';
import {
  EFFECT_REACHED,
  double,
  reachedEffect,
  testModule,
  unused,
} from './authority-source.di.spec-helper';
import { AuthoritySourceResolver } from './authority-source.resolver';
import { elevationWorld } from './authority-source.route.spec-helper';
import { NOW } from './authority-source.spec-helper';
import { ManifestTransitionAuthority } from './manifest-transition-authority';
import { RoleGrantCohortProfilesGrants } from './role-grant-module-adapters';
import { RoleGrantResolver } from './role-grant.resolver';

beforeAll(() => {
  jest.useFakeTimers({ now: NOW });
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

jest.mock('../bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));

const ID = '44444444-4444-4444-8444-444444444444';
const locale = { locale: 'en' };

async function cohortWorld(
  capability: string,
  options: Parameters<typeof elevationWorld>[2] = {},
) {
  const w = elevationWorld('operator', capability, options);
  const effect = reachedEffect();
  const app = await testModule([
    ProfileClaimsController,
    ProfileEvidenceController,
    OpsSignalsController,
    OperatorDraftsController,
    CohortProfileReleaseControlController,
    CohortProfilesAccessService,
    RoleGrantCohortProfilesGrants,
    ManifestTransitionAuthority,
    {
      provide: COHORT_PROFILE_CAPABILITY_GRANTS,
      useExisting: RoleGrantCohortProfilesGrants,
    },
    {
      provide: COHORT_PROFILE_STEP_UP,
      useClass: SessionElevationTenancyLifecycleStepUp,
    },
    { provide: WEB_CEREMONIES_RUNTIME, useValue: w.runtime },
    { provide: AuthoritySourceResolver, useValue: w.resolver },
    unused(RoleGrantResolver),
    double(OperatorDraftsService, {
      drafterFor: () => Promise.resolve('another-operator'),
      submit: effect,
    }),
    double(ProfileClaimsService, {
      checkClaims: effect,
      claimsForTenant: effect,
    }),
    double(ProfileBudgetsService, { recordBudget: effect }),
    double(ProfileLocaleAdmissionService, { admitLocale: effect }),
    double(OpsSignalsService, {
      approveInventory: effect,
      readJourney: effect,
    }),
    double(ReleaseManifestAdmissionService, { admit: effect }),
    double(ReleaseManifestTransitionService, { transition: effect }),
    double(ReleaseControlReadService, { manifests: effect, cohorts: effect }),
    {
      provide: PrismaService,
      useValue: {
        release_manifests: {
          findUnique: () =>
            Promise.resolve({ admitted_by: 'op-2', manifest_digest: 'd' }),
        },
        platform_operator_drafts: { findFirst: () => Promise.resolve(null) },
      },
    },
  ]);
  return {
    ...w,
    effects: () => effect.mock.calls.length,
    claims: app.get(ProfileClaimsController),
    evidence: app.get(ProfileEvidenceController),
    signals: app.get(OpsSignalsController),
    drafts: app.get(OperatorDraftsController),
    release: app.get(CohortProfileReleaseControlController),
  };
}

type World = Awaited<ReturnType<typeof cohortWorld>>;
type Acting = { user: { sub: string; tenant_id: string | null } };
type Write = [string, (w: World, req: Acting) => Promise<unknown>];

const WRITES: Write[] = [
  ['profile.claims.check', (w, req) => w.claims.check(req, claimsCheck)],
  [
    'profile.budget.record',
    (w, req) => w.evidence.recordBudget(req, budgetRecord),
  ],
  [
    'profile.locale.submit',
    (w, req) => w.drafts.submitLocaleEvidence(req, locale, localeEvidence),
  ],
  [
    'profile.locale.admit',
    (w, req) => w.evidence.admitLocale(req, locale, localeEvidence),
  ],
  [
    'ops.signal_inventory.draft',
    (w, req) => w.drafts.draftSignalInventory(req, signalInventory),
  ],
  [
    'ops.signal_inventory.approve',
    (w, req) => w.signals.approve(req, signalInventory),
  ],
  [
    'release.manifest.draft',
    (w, req) => w.drafts.draftManifest(req, manifestDraft),
  ],
  [
    'release.manifest.admit',
    (w, req) => w.release.admit(req, manifestAdmission),
  ],
  [
    'release.manifest.transition',
    (w, req) =>
      w.release.transition(req, { id: ID }, manifestTransition('ACTIVE')),
  ],
];

const stepUpRequired = { code: 'LIFECYCLE.STEP_UP.REQUIRED' };

describe.each(WRITES)('AS-R4-AC2 %s', (capability, run) => {
  it('is admitted with a fresh platform step-up of the acting session', async () => {
    const w = await cohortWorld(capability);
    await w.elevate('PLATFORM_TENANT_LIFECYCLE');
    await expect(run(w, w.request())).rejects.toThrow(EFFECT_REACHED);
    expect(w.effects()).toBe(1);
  });

  it('is refused with no elevation or another purpose, with no effect', async () => {
    const w = await cohortWorld(capability);
    await expect(run(w, w.request())).rejects.toMatchObject(stepUpRequired);
    await w.elevate('TENANT_LIFECYCLE');
    await expect(run(w, w.request())).rejects.toMatchObject(stepUpRequired);
    expect(w.effects()).toBe(0);
  });

  it('is refused to a principal with no platform-operator grant', async () => {
    const w = await cohortWorld(capability, { platformGrant: false });
    await w.elevate('PLATFORM_TENANT_LIFECYCLE');
    // FR-094: refused at the grant, before the step-up is asked.
    await expect(run(w, w.request())).rejects.toMatchObject({
      code: 'PROFILE.CAPABILITY.NOT_GRANTED',
    });
    expect(w.effects()).toBe(0);
  });

  it('answers an unrostered caller with the capability refusal only', async () => {
    const w = await cohortWorld(capability, { rostered: false });
    await w.elevate('PLATFORM_TENANT_LIFECYCLE');
    await expect(run(w, w.request())).rejects.toMatchObject({
      code: 'PROFILE.CAPABILITY.NOT_GRANTED',
    });
    expect(w.effects()).toBe(0);
  });
});

describe('AS-R4-AC2 reads need no step-up', () => {
  const READS: Write[] = [
    ['release.manifest.read', (w, req) => w.release.manifests(req, {})],
    ['release.cohort.read', (w, req) => w.release.cohorts(req, {})],
  ];

  it.each(READS)('%s', async (capability, run) => {
    const w = await cohortWorld(capability);
    // A read admits only the roster a write path has recorded (FR-056).
    await w.resolver.holdsForCaller(w.person, capability, { records: true });
    await expect(run(w, w.request())).rejects.toThrow(EFFECT_REACHED);
    expect(w.effects()).toBe(1);
  });
});
