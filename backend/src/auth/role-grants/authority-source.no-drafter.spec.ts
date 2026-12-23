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
import { steppedUp } from '../../cohort-profiles/testing/operator-write.spec-helper';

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
  function setup(
    capability: (typeof DRAFTERLESS)[number],
    stored: string | undefined,
  ) {
    const world = authorityWorld();
    world.grant(capability);
    const access = new CohortProfilesAccessService(
      new RoleGrantCohortProfilesGrants({} as never, world.resolver),
      steppedUp,
      { drafterFor: () => Promise.resolve(stored) },
    );
    const effect = jest.fn(() => Promise.resolve({}));
    const service = {
      admit: effect,
      admitLocale: effect,
      approveInventory: effect,
    } as never;
    return { access, service, effect };
  }
  const req = { user: { sub: OPERATOR_PERSON } };
  const refused = { code: 'PROFILE.CAPABILITY.NOT_GRANTED' };

  type Setup = ReturnType<typeof setup>;
  const ROUTES = [
    [
      'release.manifest.admit',
      ({ access, service }: Setup) =>
        new CohortProfileReleaseControlController(
          access,
          service,
          service,
          service,
          {} as never,
        ).admit(req, { manifest: '{}' } as never),
    ],
    [
      'profile.locale.admit',
      ({ access, service }: Setup) =>
        new ProfileEvidenceController(access, service, service).admitLocale(
          req,
          { locale: 'en' },
          {} as never,
        ),
    ],
    [
      'ops.signal_inventory.approve',
      ({ access, service }: Setup) =>
        new OpsSignalsController(access, service).approve(req, {} as never),
    ],
  ] as const;

  describe.each(ROUTES)('%s', (capability, run) => {
    it.each([
      ['no draft', undefined],
      ["the approver's own draft", OPERATOR_PERSON],
    ])('refuses with %s', async (_name, stored) => {
      const w = setup(capability, stored);
      await expect(run(w)).rejects.toMatchObject(refused);
      expect(w.effect).not.toHaveBeenCalled();
    });

    it("admits another operator's draft", async () => {
      const w = setup(capability, 'another-operator');
      await expect(run(w)).resolves.toEqual({});
      expect(w.effect).toHaveBeenCalledTimes(1);
    });
  });
});
