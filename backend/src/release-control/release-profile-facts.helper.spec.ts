import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { STATE_ROW_ID } from './release-control.helper';
import {
  profileFactFrom,
  readActiveProfileSnapshot,
  type ActiveProfileSnapshot,
} from './release-profile-facts.helper';

const snapshot: ActiveProfileSnapshot = {
  manifest_id: 'm1',
  tenant_ids: ['t1'],
  operation_ids: ['OP-1'],
  effective_from: new Date('2026-01-01T00:00:00Z'),
  effective_to: new Date('2026-02-01T00:00:00Z'),
};
const now = new Date('2026-01-15T00:00:00Z');

describe('profileFactFrom', () => {
  it('is true only for a bound tenant, listed operation, inside the window', () => {
    expect(profileFactFrom(snapshot, 't1', 'OP-1', false, now)).toBe(true);
  });
  it('denies without a snapshot or under emergency disable', () => {
    expect(profileFactFrom(null, 't1', 'OP-1', false, now)).toBe(false);
    expect(profileFactFrom(snapshot, 't1', 'OP-1', true, now)).toBe(false);
  });
  it('denies an unbound tenant or unlisted operation', () => {
    expect(profileFactFrom(snapshot, 't2', 'OP-1', false, now)).toBe(false);
    expect(profileFactFrom(snapshot, 't1', 'OP-2', false, now)).toBe(false);
  });
  it('treats the window as [from, to)', () => {
    expect(
      profileFactFrom(snapshot, 't1', 'OP-1', false, snapshot.effective_from),
    ).toBe(true);
    expect(
      profileFactFrom(
        snapshot,
        't1',
        'OP-1',
        false,
        new Date('2025-12-31T23:59:59Z'),
      ),
    ).toBe(false);
    expect(
      profileFactFrom(snapshot, 't1', 'OP-1', false, snapshot.effective_to),
    ).toBe(false);
  });
});

describe('readActiveProfileSnapshot', () => {
  const state = { findUnique: jest.fn() };
  const manifests = { findUnique: jest.fn() };
  const db = {
    release_control_state: state,
    release_profile_manifests: manifests,
  } as never;
  beforeEach(() => jest.resetAllMocks());

  it('returns null with no active manifest', async () => {
    state.findUnique.mockResolvedValue(null);
    await expect(readActiveProfileSnapshot(db)).resolves.toBeNull();
    state.findUnique.mockResolvedValue({ active_manifest_id: null });
    await expect(readActiveProfileSnapshot(db)).resolves.toBeNull();
    expect(manifests.findUnique).not.toHaveBeenCalled();
  });

  it('loads the active manifest by id', async () => {
    state.findUnique.mockResolvedValue({ active_manifest_id: 'm1' });
    manifests.findUnique.mockResolvedValue(snapshot);
    await expect(readActiveProfileSnapshot(db)).resolves.toBe(snapshot);
    expect(state.findUnique).toHaveBeenCalledWith({
      where: { id: STATE_ROW_ID },
      select: { active_manifest_id: true },
    });
    expect(manifests.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { manifest_id: 'm1' } }),
    );
  });

  it('returns null when the manifest row vanished', async () => {
    state.findUnique.mockResolvedValue({ active_manifest_id: 'm1' });
    manifests.findUnique.mockResolvedValue(null);
    await expect(readActiveProfileSnapshot(db)).resolves.toBeNull();
  });

  it('fails closed with 503-class RELEASE_AUTHORITY_UNAVAILABLE when unreadable', async () => {
    state.findUnique.mockRejectedValue(new Error('db'));
    await expect(readActiveProfileSnapshot(db)).rejects.toMatchObject({
      code: ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE,
    });
    await expect(readActiveProfileSnapshot(db)).rejects.toBeInstanceOf(
      DomainException,
    );
  });
});
