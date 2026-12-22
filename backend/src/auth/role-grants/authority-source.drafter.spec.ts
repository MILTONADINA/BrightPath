/** Feature 30 FR-051 / AS-R2-AC3: whoever admitted a manifest cannot transition it. */
import { Logger } from '@nestjs/common';
import { RoleGrantCohortProfilesGrants } from './role-grant-module-adapters';
import { NOW, authorityWorld } from './authority-source.world.spec-helper';

beforeAll(() => {
  jest.useFakeTimers({ now: NOW });
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const CAPABILITY = 'release.manifest.transition';

function setup() {
  const world = authorityWorld();
  world.grant(CAPABILITY);
  const adapter = new RoleGrantCohortProfilesGrants(
    {} as never,
    world.resolver,
  );
  return { world, adapter };
}

describe('AS-R2-AC3 manifest transition drafter', () => {
  it('refuses the operator who admitted the manifest', async () => {
    const { world, adapter } = setup();
    world.state.manifests = { m1: 'op-1' };
    await expect(adapter.transitionGranted('op-1', 'm1')).resolves.toBe(false);
  });

  it('admits another rostered operator', async () => {
    const { world, adapter } = setup();
    world.state.manifests = { m1: 'op-2' };
    await expect(adapter.transitionGranted('op-1', 'm1')).resolves.toBe(true);
    expect(world.manifests.findUnique).toHaveBeenCalledWith({
      where: { id: 'm1' },
      select: { admitted_by: true },
    });
  });

  it('refuses an unknown manifest and an unreadable one', async () => {
    const { world, adapter } = setup();
    await expect(adapter.transitionGranted('op-1', 'm9')).resolves.toBe(false);
    world.state.manifests = { m1: 'op-2' };
    world.manifests.findUnique.mockRejectedValue(new Error('unreachable'));
    await expect(adapter.transitionGranted('op-1', 'm1')).resolves.toBe(false);
  });

  it('refuses without the authority source', async () => {
    const adapter = new RoleGrantCohortProfilesGrants({} as never);
    await expect(adapter.transitionGranted('op-1', 'm1')).resolves.toBe(false);
  });

  it('a check that is given no drafter does not admit', async () => {
    const { world, adapter } = setup();
    await expect(
      world.resolver.decide({ capability: CAPABILITY, personId: 'op-1' }),
    ).resolves.toEqual({ granted: false, reason: 'DRAFTER_UNKNOWN' });
    await expect(adapter.platformGranted('op-1', CAPABILITY)).resolves.toBe(
      false,
    );
  });
});
