import { ReleaseAuthorityStore } from './release-authority-store.service';
import {
  LIVE_ACTIVATION_CEILING,
  assertWithinLiveActivationCeiling,
} from './release-authority-snapshot-bound.helper';

describe('OP-GATES release-authority snapshot bound', () => {
  it('refuses rather than truncates past the live-activation ceiling', () => {
    expect(() =>
      assertWithinLiveActivationCeiling(LIVE_ACTIVATION_CEILING),
    ).not.toThrow();
    expect(() =>
      assertWithinLiveActivationCeiling(LIVE_ACTIVATION_CEILING + 1),
    ).toThrow(/refusing a partial/);
  });

  it('reads one past the ceiling and bounds manifests by the activation count', async () => {
    const calls: Record<string, unknown[]> = { act: [], man: [] };
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ now: new Date() }]),
      release_authority_fences: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
      release_authority_activations: {
        findMany: jest.fn((a: unknown) => {
          calls.act.push(a);
          return Promise.resolve([
            { manifest_digest: 'd1', state: 'ENABLED' },
            { manifest_digest: 'd2', state: 'STAGED' },
          ]);
        }),
      },
      release_authority_manifests: {
        findMany: jest.fn((a: unknown) => {
          calls.man.push(a);
          return Promise.resolve([]);
        }),
      },
    };
    const prisma = { $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) };
    const store = new ReleaseAuthorityStore(prisma as never);
    await store.snapshot('target').catch(() => undefined);
    expect(calls.act[0]).toMatchObject({ take: LIVE_ACTIVATION_CEILING + 1 });
    expect(calls.man[0]).toMatchObject({ take: 2 });
  });

  it('fails closed when the store returns more live activations than the ceiling', async () => {
    const many = Array.from(
      { length: LIVE_ACTIVATION_CEILING + 1 },
      (_, i) => ({ manifest_digest: `d${i}`, state: 'ENABLED' }),
    );
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ now: new Date() }]),
      release_authority_fences: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
      release_authority_activations: {
        findMany: jest.fn().mockResolvedValue(many),
      },
      release_authority_manifests: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const prisma = { $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) };
    await expect(
      new ReleaseAuthorityStore(prisma as never).snapshot('target'),
    ).rejects.toThrow(/refusing a partial/);
    expect(tx.release_authority_manifests.findMany).not.toHaveBeenCalled();
  });
});
