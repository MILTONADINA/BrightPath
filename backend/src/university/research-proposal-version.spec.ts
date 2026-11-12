// BPB-RESEARCH-SUPERVISION FR-003 / US-77.2 - immutable proposal versions.
import {
  appendProposalVersion,
  findProposalVersion,
} from './research-proposal-version.helper';

const DIGEST_A = 'a'.repeat(64);
const DIGEST_B = 'b'.repeat(64);

describe('research supervision FR-003 proposal versions', () => {
  it('FR-003 appends an immutable version with transition provenance and never edits earlier versions', () => {
    const first = appendProposalVersion([], {
      contentDigest: DIGEST_A,
      transition: 'submitted',
      actorId: 'student-1',
      recordedAt: 1,
      baseVersion: 0,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = appendProposalVersion(first.versions, {
      contentDigest: DIGEST_B,
      transition: 'revision_required',
      actorId: 'panel-1',
      recordedAt: 2,
      baseVersion: 1,
    });
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.versions.map((v) => v.version)).toEqual([1, 2]);
    expect(first.versions[0]).toMatchObject({
      version: 1,
      contentDigest: DIGEST_A,
      transition: 'submitted',
    });
    expect(second.versions[0]).toEqual(first.versions[0]);
    expect(Object.isFrozen(second.versions[0])).toBe(true);
  });

  it('FR-003 refuses a stale base instead of forking the proposal', () => {
    const first = appendProposalVersion([], {
      contentDigest: DIGEST_A,
      transition: 'submitted',
      actorId: 'student-1',
      recordedAt: 1,
      baseVersion: 0,
    });
    if (!first.ok) throw new Error('setup failed');
    const stale = appendProposalVersion(first.versions, {
      contentDigest: DIGEST_B,
      transition: 'submitted',
      actorId: 'student-1',
      recordedAt: 2,
      baseVersion: 0,
    });
    expect(stale).toEqual({ ok: false, reason: 'VERSION_CONFLICT' });
  });

  it('FR-003 requires a well-formed content digest, a known transition and an actor', () => {
    const base = {
      transition: 'submitted' as const,
      actorId: 'student-1',
      recordedAt: 1,
      baseVersion: 0,
    };
    expect(
      appendProposalVersion([], { ...base, contentDigest: 'short' }),
    ).toEqual({
      ok: false,
      reason: 'DIGEST_INVALID',
    });
    expect(
      appendProposalVersion([], {
        ...base,
        contentDigest: DIGEST_A,
        transition: 'approved_forever' as never,
      }),
    ).toEqual({ ok: false, reason: 'TRANSITION_INVALID' });
    expect(
      appendProposalVersion([], {
        ...base,
        contentDigest: DIGEST_A,
        actorId: '',
      }),
    ).toEqual({
      ok: false,
      reason: 'ACTOR_REQUIRED',
    });
  });

  it('US-77.2 keeps a superseded version retrievable and returns null only for an unknown version', () => {
    const one = appendProposalVersion([], {
      contentDigest: DIGEST_A,
      transition: 'submitted',
      actorId: 'student-1',
      recordedAt: 1,
      baseVersion: 0,
    });
    if (!one.ok) throw new Error('setup failed');
    expect(findProposalVersion(one.versions, 1)?.contentDigest).toBe(DIGEST_A);
    expect(findProposalVersion(one.versions, 9)).toBeNull();
  });
});
