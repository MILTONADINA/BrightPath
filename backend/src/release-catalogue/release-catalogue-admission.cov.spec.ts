import { ReleaseCatalogueAdmissionService } from './release-catalogue-admission.service';

jest.mock('../release-control/release-control-runtime.helper', () => ({
  PRODUCTION_ADMISSION_ACCEPTED: true,
}));

const DIGEST = 'digest-test-1';
const NOW = 1_000_000;

function build(state: unknown, manifest: unknown) {
  const prisma = {
    release_control_state: { findUnique: jest.fn().mockResolvedValue(state) },
    release_profile_manifests: {
      findUnique: jest.fn().mockResolvedValue(manifest),
    },
  };
  const svc = new ReleaseCatalogueAdmissionService(prisma as never, DIGEST);
  return { prisma, svc };
}

const good = (over: Record<string, unknown> = {}) => ({
  operation_ids: ['op.a', 'op.b'],
  effective_from: new Date(NOW - 1000),
  effective_to: new Date(NOW + 1000),
  catalogue_digest: DIGEST,
  ...over,
});

describe('ReleaseCatalogueAdmissionService (admission accepted)', () => {
  it('admits the active manifest operations and reads afresh on every call (no positive cache)', async () => {
    const { prisma, svc } = build(
      { active_manifest_id: 'm1', emergency_disabled: false },
      good(),
    );
    const first = await svc.admittedOperationIds(NOW);
    expect([...(first as ReadonlySet<string>)].sort()).toEqual([
      'op.a',
      'op.b',
    ]);
    const second = await svc.admittedOperationIds(NOW + 10);
    expect(second).not.toBe(first);
    expect(prisma.release_control_state.findUnique).toHaveBeenCalledTimes(2);
    expect(prisma.release_profile_manifests.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { manifest_id: 'm1' } }),
    );
    prisma.release_control_state.findUnique.mockResolvedValueOnce({
      active_manifest_id: 'm1',
      emergency_disabled: true,
    });
    expect((await svc.admittedOperationIds(NOW + 20))?.size).toBe(0);
  });

  it.each([
    ['no state row', null, good()],
    [
      'no active manifest',
      { active_manifest_id: null, emergency_disabled: false },
      good(),
    ],
    [
      'emergency disabled',
      { active_manifest_id: 'm1', emergency_disabled: true },
      good(),
    ],
    [
      'manifest missing',
      { active_manifest_id: 'm1', emergency_disabled: false },
      null,
    ],
    [
      'before window',
      { active_manifest_id: 'm1', emergency_disabled: false },
      good({ effective_from: new Date(NOW + 5) }),
    ],
    [
      'after window',
      { active_manifest_id: 'm1', emergency_disabled: false },
      good({ effective_to: new Date(NOW) }),
    ],
    [
      'digest mismatch',
      { active_manifest_id: 'm1', emergency_disabled: false },
      good({ catalogue_digest: 'other' }),
    ],
  ])('admits nothing: %s', async (_n, state, manifest) => {
    const { svc } = build(state, manifest);
    const out = await svc.admittedOperationIds(NOW);
    expect((out as ReadonlySet<string>).size).toBe(0);
  });

  it('returns null and does not cache when the store is unreadable', async () => {
    const { prisma, svc } = build(null, null);
    prisma.release_control_state.findUnique.mockRejectedValueOnce(
      new Error('down'),
    );
    expect(await svc.admittedOperationIds(NOW)).toBeNull();
    prisma.release_control_state.findUnique.mockResolvedValueOnce({
      active_manifest_id: 'm1',
      emergency_disabled: false,
    });
    prisma.release_profile_manifests.findUnique.mockResolvedValueOnce(good());
    const again = await svc.admittedOperationIds(NOW + 1);
    expect((again as ReadonlySet<string>).has('op.a')).toBe(true);
  });
});
