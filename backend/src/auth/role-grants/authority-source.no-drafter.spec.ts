/**
 * Feature 30 FR-059 / AS-R3-AC5: no approval is admitted while no record names
 * who drafted the item. Driven through the real routes and resolver.
 */
import { Logger } from '@nestjs/common';
import { OpsSignalsController } from '../../cohort-profiles/ops-signals.controller';
import { ProfileEvidenceController } from '../../cohort-profiles/profile-evidence.controller';
import { CohortProfileReleaseControlController } from '../../cohort-profiles/release-control.controller';
import {
  NOW,
  HOLDER,
  OPERATOR_PERSON,
  authorityWorld,
} from './authority-source.world.spec-helper';
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import { RoleGrantCohortProfilesGrants } from './role-grant-module-adapters';
import {
  localeEvidence,
  manifestAdmission,
  signalInventory,
  steppedUp,
} from '../../cohort-profiles/testing/operator-write.spec-helper';
import {
  COHORT_PROFILE_CAPABILITY_GRANTS,
  COHORT_PROFILE_STEP_UP,
} from '../../cohort-profiles/cohort-profiles-capability.port';
import { OperatorDraftsService } from '../../cohort-profiles/operator-drafts.service';
import { OpsSignalsService } from '../../cohort-profiles/ops-signals.service';
import { ProfileBudgetsService } from '../../cohort-profiles/profile-budgets.service';
import { ProfileLocaleAdmissionService } from '../../cohort-profiles/profile-locale-admission.service';
import { ReleaseControlReadService } from '../../cohort-profiles/release-control-read.service';
import { ReleaseManifestAdmissionService } from '../../cohort-profiles/release-manifest-admission.service';
import { ReleaseManifestTransitionService } from '../../cohort-profiles/release-manifest-transition.service';
import {
  EFFECT_REACHED,
  double,
  reachedEffect,
  testModule,
  unused,
} from './authority-source.di.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthoritySourceResolver } from './authority-source.resolver';
import { ManifestTransitionAuthority } from './manifest-transition-authority';
import { RoleGrantResolver } from './role-grant.resolver';

beforeAll(() => {
  jest.useFakeTimers({ now: NOW });
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const DRAFTERLESS = [
  'research.ethics.approve',
  'profile.locale.admit',
  'ops.signal_inventory.approve',
  'release.manifest.admit',
  'release.manifest.transition',
] as const;

describe.each(DRAFTERLESS)('AS-R3-AC5 %s', (capability) => {
  const person = () =>
    capability.startsWith('research.') ? HOLDER : OPERATOR_PERSON;
  const question = () => ({
    capability,
    personId: person(),
    tenantId: 't1',
    schoolId: 's1',
  });

  it.each([undefined, ''])('is refused with drafter %j', async (drafterId) => {
    const world = authorityWorld();
    world.grant(capability);
    await expect(
      world.resolver.decide({ ...question(), drafterId }),
    ).resolves.toEqual({ granted: false, reason: 'DRAFTER_UNKNOWN' });
  });

  // Only a withdrawal of ethics scope is not an approval.
  it('treats a withdrawal as one only where the capability allows it', async () => {
    const world = authorityWorld();
    world.grant(capability);
    const decision = await world.resolver.decide({
      ...question(),
      withdraws: true,
    });
    expect(decision.granted).toBe(capability === 'research.ethics.approve');
  });

  it('is admitted only to someone other than a named drafter', async () => {
    const world = authorityWorld();
    world.grant(capability);
    await expect(
      world.resolver.decide({ ...question(), drafterId: 'another' }),
    ).resolves.toEqual({ granted: true });
    await expect(
      world.resolver.decide({ ...question(), drafterId: person() }),
    ).resolves.toEqual({ granted: false, reason: 'DRAFTER_CANNOT_APPROVE' });
  });
});

/**
 * FR-063: the approval routes pass the stored drafter. With none, or with the
 * approver's own draft, they refuse with no effect.
 */
describe('AS-R4-AC3 approval routes and the stored drafter', () => {
  async function setup(
    capability: (typeof DRAFTERLESS)[number],
    stored: string | undefined,
  ) {
    const world = authorityWorld();
    world.grant(capability);
    const effect = reachedEffect();
    const app = await testModule([
      ProfileEvidenceController,
      OpsSignalsController,
      CohortProfileReleaseControlController,
      CohortProfilesAccessService,
      RoleGrantCohortProfilesGrants,
      {
        provide: COHORT_PROFILE_CAPABILITY_GRANTS,
        useExisting: RoleGrantCohortProfilesGrants,
      },
      { provide: COHORT_PROFILE_STEP_UP, useValue: steppedUp },
      { provide: AuthoritySourceResolver, useValue: world.resolver },
      // The routes' live platform grant guard runs for real over the world.
      { provide: PrismaService, useValue: world.prisma },
      unused(RoleGrantResolver),
      unused(ProfileBudgetsService),
      unused(ReleaseManifestTransitionService),
      unused(ReleaseControlReadService),
      unused(ManifestTransitionAuthority),
      double(OperatorDraftsService, {
        drafterFor: () => Promise.resolve(stored),
      }),
      double(ReleaseManifestAdmissionService, { admit: effect }),
      double(ProfileLocaleAdmissionService, { admitLocale: effect }),
      double(OpsSignalsService, { approveInventory: effect }),
    ]);
    return { app, effect };
  }
  const req = { user: { sub: OPERATOR_PERSON } };
  const refused = { code: 'PROFILE.CAPABILITY.NOT_GRANTED' };

  type Setup = Awaited<ReturnType<typeof setup>>;
  const ROUTES = [
    [
      'release.manifest.admit',
      ({ app }: Setup) =>
        app
          .get(CohortProfileReleaseControlController)
          .admit(req, manifestAdmission),
    ],
    [
      'profile.locale.admit',
      ({ app }: Setup) =>
        app
          .get(ProfileEvidenceController)
          .admitLocale(req, { locale: 'en' }, localeEvidence),
    ],
    [
      'ops.signal_inventory.approve',
      ({ app }: Setup) =>
        app.get(OpsSignalsController).approve(req, signalInventory),
    ],
  ] as const;

  describe.each(ROUTES)('%s', (capability, run) => {
    it.each([
      ['no draft', undefined],
      ["the approver's own draft", OPERATOR_PERSON],
    ])('refuses with %s', async (_name, stored) => {
      const w = await setup(capability, stored);
      await expect(run(w)).rejects.toMatchObject(refused);
      expect(w.effect).not.toHaveBeenCalled();
    });

    it("admits another operator's draft", async () => {
      const w = await setup(capability, 'another-operator');
      await expect(run(w)).rejects.toThrow(EFFECT_REACHED);
      expect(w.effect).toHaveBeenCalledTimes(1);
    });
  });
});
