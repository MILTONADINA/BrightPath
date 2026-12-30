/** Feature 30 FR-051 / AS-R2-AC3: whoever admitted a manifest cannot transition it. */
import { Logger } from '@nestjs/common';
import { transitionAuthority } from './authority-source.di.spec-helper';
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

async function setup() {
  const world = authorityWorld();
  world.grant(CAPABILITY);
  const check = await transitionAuthority(
    {
      release_manifests: world.manifests,
      platform_operator_drafts: world.drafts,
    },
    world.resolver,
  );
  const adapter = new RoleGrantCohortProfilesGrants(
    {} as never,
    world.resolver,
  );
  return { world, check, adapter };
}

describe('AS-R2-AC3 manifest transition drafter', () => {
  it('refuses the operator who admitted the manifest', async () => {
    const { world, check } = await setup();
    world.state.manifests = { m1: 'op-1' };
    await expect(check.transitionGranted('op-1', 'm1')).resolves.toBe(false);
  });

  it('admits another rostered operator', async () => {
    const { world, check } = await setup();
    world.state.manifests = { m1: 'op-2' };
    await expect(check.transitionGranted('op-1', 'm1')).resolves.toBe(true);
    expect(world.manifests.findUnique).toHaveBeenCalledWith({
      where: { id: 'm1' },
      select: { admitted_by: true, manifest_digest: true },
    });
  });

  it('refuses whoever drafted the manifest, though another admitted it', async () => {
    const { world, check } = await setup();
    world.state.manifests = { m1: 'op-2' };
    world.drafts.findFirst.mockResolvedValue({ id: 'draft-1' });
    await expect(check.transitionGranted('op-1', 'm1')).resolves.toBe(false);
    expect(world.drafts.findFirst).toHaveBeenCalledWith({
      where: {
        kind: 'RELEASE_MANIFEST',
        content_digest: 'digest-of-m1',
        drafted_by: 'op-1',
      },
      select: { id: true },
    });
    world.drafts.findFirst.mockRejectedValue(new Error('unreachable'));
    await expect(check.transitionGranted('op-1', 'm1')).resolves.toBe(false);
  });

  it('refuses an unknown manifest and an unreadable one', async () => {
    const { world, check } = await setup();
    await expect(check.transitionGranted('op-1', 'm9')).resolves.toBe(false);
    world.state.manifests = { m1: 'op-2' };
    world.manifests.findUnique.mockRejectedValue(new Error('unreachable'));
    await expect(check.transitionGranted('op-1', 'm1')).resolves.toBe(false);
  });

  it('a check that is given no drafter does not admit', async () => {
    const { world, adapter } = await setup();
    await expect(
      world.resolver.decide({ capability: CAPABILITY, personId: 'op-1' }),
    ).resolves.toEqual({ granted: false, reason: 'DRAFTER_UNKNOWN' });
    await expect(adapter.platformGranted('op-1', CAPABILITY)).resolves.toBe(
      false,
    );
  });
});
