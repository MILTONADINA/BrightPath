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

/** The routes that have no drafter to pass refuse, with no effect. */
describe('AS-R3-AC5 routes with no drafter record', () => {
  function setup(capability: (typeof DRAFTERLESS)[number]) {
    const world = authorityWorld();
    world.grant(capability);
    const access = new CohortProfilesAccessService(
      new RoleGrantCohortProfilesGrants({} as never, world.resolver),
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

  it('manifest admission', async () => {
    const { access, service, effect } = setup('release.manifest.admit');
    const c = new CohortProfileReleaseControlController(
      access,
      service,
      service,
      service,
      {} as never,
    );
    await expect(c.admit(req, {} as never)).rejects.toMatchObject(refused);
    expect(effect).not.toHaveBeenCalled();
  });

  it('locale admission', async () => {
    const { access, service, effect } = setup('profile.locale.admit');
    const c = new ProfileEvidenceController(access, service, service);
    await expect(
      c.admitLocale(req, { locale: 'en' }, {} as never),
    ).rejects.toMatchObject(refused);
    expect(effect).not.toHaveBeenCalled();
  });

  it('signal inventory approval', async () => {
    const { access, service, effect } = setup('ops.signal_inventory.approve');
    const c = new OpsSignalsController(access, service);
    await expect(c.approve(req, {} as never)).rejects.toMatchObject(refused);
    expect(effect).not.toHaveBeenCalled();
  });
});
