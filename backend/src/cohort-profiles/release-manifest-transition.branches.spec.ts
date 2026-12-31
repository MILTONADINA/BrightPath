import { Prisma } from '@prisma/client';
import { ReleaseManifestTransitionService } from './release-manifest-transition.service';
import { requestDigest } from './cohort-profiles-schema';
import { verifyQuorum } from '../common/release-manifest-verifier';
import { transitionAction } from './release-transition.helper';

jest.mock('../common/release-manifest-verifier', () => ({
  verifyQuorum: jest.fn(),
}));
jest.mock('./release-transition.helper', () => ({
  transitionAction: jest.fn(),
  transitionPayload: jest.fn().mockReturnValue('payload'),
}));
jest.mock('./release-environment', () => ({
  releaseEnvironment: jest.fn().mockReturnValue('staging'),
}));
jest.mock('./control-plane-audit.helper', () => ({
  writeControlAudit: jest.fn().mockResolvedValue(undefined),
}));

const NOW = new Date('2026-06-01T00:00:00Z');
const dto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'i1',
    expected_state: 'STAGED',
    target_state: 'ACTIVE',
    signatures: [{ signature: 's1' }, { signature: 's2' }],
    ...over,
  }) as never;
const digest = requestDigest('release.manifest.transition', {
  ...(dto() as object),
  manifestId: 'm1',
});
const manifest = {
  id: 'm1',
  state: 'STAGED',
  manifest_digest: 'md',
  cohort_key: 'ck',
  environment: 'staging',
};
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

function setup() {
  const tx = {
    release_manifests: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    manifest_transitions: { create: jest.fn() },
  };
  const prisma = {
    manifest_transitions: { findUnique: jest.fn().mockResolvedValue(null) },
    release_manifests: { findFirst: jest.fn().mockResolvedValue(manifest) },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return {
    tx,
    prisma,
    svc: new ReleaseManifestTransitionService(
      { requireOperatorAtEffect: async () => undefined },
      prisma as never,
      {} as never,
    ),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  (transitionAction as jest.Mock).mockReturnValue('activate');
  (verifyQuorum as jest.Mock).mockReturnValue(null);
});

describe('ReleaseManifestTransitionService.transition', () => {
  it('replays an identical committed transition and refuses a different request under the intent', async () => {
    const { prisma, svc } = setup();
    prisma.manifest_transitions.findUnique.mockResolvedValue({
      id: 'tr1',
      request_digest: digest,
    });
    await expect(
      svc.transition('actor', 'm1', dto(), NOW),
    ).resolves.toMatchObject({ id: 'tr1' });
    expect(prisma.release_manifests.findFirst).not.toHaveBeenCalled();
    prisma.manifest_transitions.findUnique.mockResolvedValue({
      id: 'tr1',
      request_digest: 'other',
    });
    await expect(
      svc.transition('actor', 'm1', dto(), NOW),
    ).rejects.toMatchObject({ code: expect.stringContaining('INTENT') });
  });

  it('is not found for a manifest outside the current environment', async () => {
    const { prisma, svc } = setup();
    prisma.release_manifests.findFirst.mockResolvedValue(null);
    await expect(
      svc.transition('actor', 'm1', dto(), NOW),
    ).rejects.toMatchObject({ code: expect.stringContaining('NOT_FOUND') });
    expect(prisma.release_manifests.findFirst.mock.calls[0][0].where).toEqual({
      id: 'm1',
      environment: 'staging',
    });
  });

  it('refuses a state that moved, and a transition that is not permitted, before checking signatures', async () => {
    const { svc } = setup();
    await expect(
      svc.transition('actor', 'm1', dto({ expected_state: 'DRAFT' }), NOW),
    ).rejects.toMatchObject({ code: expect.stringContaining('CONFLICT') });
    (transitionAction as jest.Mock).mockReturnValue(null);
    await expect(
      svc.transition('actor', 'm1', dto(), NOW),
    ).rejects.toMatchObject({ code: expect.stringContaining('NOT_PERMITTED') });
    expect(verifyQuorum).not.toHaveBeenCalled();
  });

  it('a refused quorum is audited and refuses the transition without moving state', async () => {
    const { tx, svc } = setup();
    (verifyQuorum as jest.Mock).mockReturnValue('QUORUM_MISSING');
    await expect(
      svc.transition('actor', 'm1', dto(), NOW),
    ).rejects.toBeDefined();
    expect(tx.release_manifests.updateMany).not.toHaveBeenCalled();
    const { writeControlAudit } = jest.requireMock(
      './control-plane-audit.helper',
    );
    expect(writeControlAudit.mock.calls[0][1]).toMatchObject({
      action: 'release.manifest.transition_refused',
      resource_id: 'm1',
      actor_id: 'actor',
    });
  });

  it('activating supersedes the previously active manifest of the cohort in the same transaction', async () => {
    const { tx, svc } = setup();
    tx.manifest_transitions.create.mockResolvedValue({ id: 'tr1' });
    await expect(svc.transition('actor', 'm1', dto(), NOW)).resolves.toEqual({
      id: 'tr1',
    });
    expect(tx.release_manifests.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: 'm1', state: 'STAGED' },
      data: { state: 'ACTIVE', state_changed_at: NOW },
    });
    expect(tx.release_manifests.updateMany.mock.calls[1][0]).toMatchObject({
      where: {
        environment: 'staging',
        cohort_key: 'ck',
        state: 'ACTIVE',
        id: { not: 'm1' },
      },
      data: { state: 'SUPERSEDED' },
    });
    expect(tx.manifest_transitions.create.mock.calls[0][0].data).toMatchObject({
      manifest_id: 'm1',
      from_state: 'STAGED',
      to_state: 'ACTIVE',
      intent_id: 'i1',
      request_digest: digest,
      actor_id: 'actor',
    });
    expect(
      tx.manifest_transitions.create.mock.calls[0][0].data.receipt_digest,
    ).toMatch(/^[0-9a-f]{64}$/);
  });

  it('a non-activating transition supersedes nothing, and a lost compare-and-set conflicts', async () => {
    const { tx, svc } = setup();
    tx.manifest_transitions.create.mockResolvedValue({ id: 'tr2' });
    await svc.transition('actor', 'm1', dto({ target_state: 'RETIRED' }), NOW);
    expect(tx.release_manifests.updateMany).toHaveBeenCalledTimes(1);
    tx.release_manifests.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      svc.transition('actor', 'm1', dto(), NOW),
    ).rejects.toMatchObject({ code: expect.stringContaining('CONFLICT') });
  });

  it('on a unique race returns the winner of the same request, refuses a different one, conflicts without a winner, rethrows others', async () => {
    const { tx, prisma, svc } = setup();
    tx.manifest_transitions.create.mockRejectedValue(unique());
    prisma.manifest_transitions.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'win', request_digest: digest });
    await expect(
      svc.transition('actor', 'm1', dto(), NOW),
    ).resolves.toMatchObject({ id: 'win' });
    prisma.manifest_transitions.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'win', request_digest: 'other' });
    await expect(
      svc.transition('actor', 'm1', dto(), NOW),
    ).rejects.toMatchObject({ code: expect.stringContaining('INTENT') });
    prisma.manifest_transitions.findUnique.mockResolvedValue(null);
    await expect(
      svc.transition('actor', 'm1', dto(), NOW),
    ).rejects.toMatchObject({ code: expect.stringContaining('CONFLICT') });
    const boom = new Error('boom');
    tx.manifest_transitions.create.mockRejectedValue(boom);
    await expect(svc.transition('actor', 'm1', dto(), NOW)).rejects.toBe(boom);
  });
});
