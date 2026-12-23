/**
 * Feature 30 FR-061 / AS-R4-AC2: every cohort operator write needs a fresh
 * platform step-up of the acting session on top of the roster grant. Real
 * controllers, access service, grant adapter, source resolver, step-up adapter
 * and PurposeElevationVerifier.
 */
import { Logger } from '@nestjs/common';
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import { OperatorDraftsController } from '../../cohort-profiles/operator-drafts.controller';
import { OpsSignalsController } from '../../cohort-profiles/ops-signals.controller';
import { ProfileClaimsController } from '../../cohort-profiles/profile-claims.controller';
import { ProfileEvidenceController } from '../../cohort-profiles/profile-evidence.controller';
import { CohortProfileReleaseControlController } from '../../cohort-profiles/release-control.controller';
import { SessionElevationTenancyLifecycleStepUp } from '../../tenancy-lifecycle/session-elevation-step-up.adapter';
import { elevationWorld } from './authority-source.route.spec-helper';
import { NOW } from './authority-source.spec-helper';
import { ManifestTransitionAuthority } from './manifest-transition-authority';
import { RoleGrantCohortProfilesGrants } from './role-grant-module-adapters';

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
const body = { intent_id: ID, manifest: '{}' } as never;

function cohortWorld(
  capability: string,
  options: Parameters<typeof elevationWorld>[2] = {},
) {
  const w = elevationWorld('operator', capability, options);
  const access = new CohortProfilesAccessService(
    new RoleGrantCohortProfilesGrants({} as never, w.resolver),
    new SessionElevationTenancyLifecycleStepUp(w.runtime as never),
    { drafterFor: () => Promise.resolve('another-operator') },
  );
  const effect = jest.fn(() => Promise.resolve({}));
  const service = {
    checkClaims: effect,
    recordBudget: effect,
    admitLocale: effect,
    approveInventory: effect,
    admit: effect,
    transition: effect,
    submit: effect,
    readJourney: effect,
    manifests: effect,
    cohorts: effect,
    claimsForTenant: effect,
  } as never;
  const transitions = new ManifestTransitionAuthority(
    {
      release_manifests: {
        findUnique: () =>
          Promise.resolve({ admitted_by: 'op-2', manifest_digest: 'd' }),
      },
      platform_operator_drafts: { findFirst: () => Promise.resolve(null) },
    } as never,
    w.resolver,
  );
  return {
    ...w,
    effects: () => effect.mock.calls.length,
    claims: new ProfileClaimsController(access, service),
    evidence: new ProfileEvidenceController(access, service, service),
    signals: new OpsSignalsController(access, service),
    drafts: new OperatorDraftsController(access, service),
    release: new CohortProfileReleaseControlController(
      access,
      service,
      service,
      service,
      transitions,
    ),
  };
}

type World = ReturnType<typeof cohortWorld>;
type Write = [string, (w: World, req: never) => Promise<unknown>];

const WRITES: Write[] = [
  ['profile.claims.check', (w, req) => w.claims.check(req, body)],
  ['profile.budget.record', (w, req) => w.evidence.recordBudget(req, body)],
  [
    'profile.locale.submit',
    (w, req) => w.drafts.submitLocaleEvidence(req, locale, body),
  ],
  [
    'profile.locale.admit',
    (w, req) => w.evidence.admitLocale(req, locale, body),
  ],
  [
    'ops.signal_inventory.draft',
    (w, req) => w.drafts.draftSignalInventory(req, body),
  ],
  ['ops.signal_inventory.approve', (w, req) => w.signals.approve(req, body)],
  ['release.manifest.draft', (w, req) => w.drafts.draftManifest(req, body)],
  ['release.manifest.admit', (w, req) => w.release.admit(req, body)],
  [
    'release.manifest.transition',
    (w, req) => w.release.transition(req, { id: ID }, body),
  ],
];

const stepUpRequired = { code: 'LIFECYCLE.STEP_UP.REQUIRED' };

describe.each(WRITES)('AS-R4-AC2 %s', (capability, run) => {
  it('is admitted with a fresh platform step-up of the acting session', async () => {
    const w = cohortWorld(capability);
    await w.elevate('PLATFORM_TENANT_LIFECYCLE');
    await run(w, w.request());
    expect(w.effects()).toBe(1);
  });

  it('is refused with no elevation or another purpose, with no effect', async () => {
    const w = cohortWorld(capability);
    await expect(run(w, w.request())).rejects.toMatchObject(stepUpRequired);
    await w.elevate('TENANT_LIFECYCLE');
    await expect(run(w, w.request())).rejects.toMatchObject(stepUpRequired);
    expect(w.effects()).toBe(0);
  });

  it('is refused to a principal with no platform-operator grant', async () => {
    const w = cohortWorld(capability, { platformGrant: false });
    await w.elevate('PLATFORM_TENANT_LIFECYCLE');
    await expect(run(w, w.request())).rejects.toMatchObject(stepUpRequired);
    expect(w.effects()).toBe(0);
  });

  it('answers an unrostered caller with the capability refusal only', async () => {
    const w = cohortWorld(capability, { rostered: false });
    await w.elevate('PLATFORM_TENANT_LIFECYCLE');
    await expect(run(w, w.request())).rejects.toMatchObject({
      code: 'PROFILE.CAPABILITY.NOT_GRANTED',
    });
    expect(w.effects()).toBe(0);
  });
});

describe('AS-R4-AC2 reads need no step-up', () => {
  it.each([
    [
      'release.manifest.read',
      (w: World, req: never) => w.release.manifests(req, {}),
    ],
    [
      'release.cohort.read',
      (w: World, req: never) => w.release.cohorts(req, {}),
    ],
  ] as const)('%s', async (capability, run) => {
    const w = cohortWorld(capability);
    // A read admits only the roster a write path has recorded (FR-056).
    await w.resolver.holdsForCaller(w.person, capability, { records: true });
    await run(w, w.request());
    expect(w.effects()).toBe(1);
  });
});
