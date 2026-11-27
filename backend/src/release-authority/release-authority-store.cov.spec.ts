import { ReleaseAuthorityStore } from './release-authority-store.service';
import { readCohortAssignments } from './release-authority-cohort-read.helper';
import {
  databaseNow,
  lookupTransition,
} from './release-authority-store-transition.helper';
import { isPreCommitFailure } from './release-authority-transition.helper';

jest.mock('./release-authority-cohort-read.helper', () => ({
  readCohortAssignments: jest.fn(),
}));
jest.mock('./release-authority-store-transition.helper', () => ({
  commitTransition: jest.fn(),
  databaseNow: jest.fn(),
  lookupTransition: jest.fn(),
}));
jest.mock('./release-authority-transition.helper', () => ({
  isPreCommitFailure: jest.fn(),
  transitionRequestDigest: jest.fn(() => 'digest-1'),
}));

const NOW = new Date('2026-06-01T00:00:00Z');
const req = { intent_id: 'i1' } as never;

function store(over: Record<string, unknown> = {}) {
  const prisma = {
    release_authority_fences: { findUnique: jest.fn() },
    $transaction: jest.fn(),
    ...over,
  };
  return { prisma, store: new ReleaseAuthorityStore(prisma as never) };
}

describe('ReleaseAuthorityStore reads', () => {
  beforeEach(() => jest.clearAllMocks());

  it('builds selectable manifests only for live, valid activations', async () => {
    (databaseNow as jest.Mock).mockResolvedValue(NOW);
    const from = new Date('2026-05-01T00:00:00Z');
    const to = new Date('2026-07-01T00:00:00Z');
    const tx = {
      release_authority_fences: {
        findUnique: jest.fn().mockResolvedValue({ generation: 7n }),
      },
      release_authority_activations: {
        findMany: jest.fn().mockResolvedValue([
          { manifest_digest: 'd1', target_key: 'tk', state: 'ENABLED' },
          { manifest_digest: 'd2', target_key: 'tk', state: 'STAGED' },
          { manifest_digest: 'd3', target_key: 'tk', state: 'BOGUS' },
          { manifest_digest: 'd4', target_key: 'tk', state: 'ENABLED' },
        ]),
      },
      release_authority_manifests: {
        findMany: jest.fn().mockResolvedValue([
          {
            manifest_digest: 'd1',
            cohort_id: null,
            cohort_revision: null,
            effective_from: from,
            effective_to: to,
            enabled_operations: ['op'],
            sequence: 3n,
            policy_digest: 'pd',
            artifact_manifest_digest: null,
            manifest_bytes: 'b1',
          },
          {
            manifest_digest: 'd2',
            cohort_id: 'c1',
            cohort_revision: 2,
            effective_from: from,
            effective_to: to,
            enabled_operations: [],
            sequence: null,
            policy_digest: 'pd',
            artifact_manifest_digest: 'art',
            manifest_bytes: 'b2',
          },
          {
            manifest_digest: 'd3',
            effective_from: from,
            effective_to: to,
          },
        ]),
      },
    };
    const { store: s, prisma } = store({
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    });
    const snap = await s.snapshot('tk');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(snap.generation).toBe(7n);
    expect(snap.now).toBe(NOW);
    expect(snap.manifests.map((m) => m.manifest_digest)).toEqual(['d1', 'd2']);
    expect(snap.manifests[0]).toMatchObject({
      state: 'ENABLED',
      cohort: null,
      sequence: 3,
      artifact_manifest_digest: '',
    });
    expect(snap.manifests[1]).toMatchObject({
      state: 'STAGED',
      cohort: { cohort_id: 'c1', revision: 2 },
      sequence: 0,
    });
  });

  it('delegates cohort reads and reads the fence generation', async () => {
    (readCohortAssignments as jest.Mock).mockResolvedValue(['a']);
    const { store: s, prisma } = store();
    await expect(s.cohortAssignments('tk', 't1', null)).resolves.toEqual(['a']);
    expect(readCohortAssignments).toHaveBeenCalledWith(
      prisma,
      'tk',
      't1',
      null,
    );
    prisma.release_authority_fences.findUnique
      .mockResolvedValueOnce({ generation: 9n })
      .mockResolvedValueOnce(null);
    await expect(s.generation('tk')).resolves.toBe(9n);
    await expect(s.generation('tk')).resolves.toBe(0n);
    expect(prisma.release_authority_fences.findUnique).toHaveBeenCalledWith({
      where: { target_key: 'tk' },
    });
  });
});

describe('ReleaseAuthorityStore.transition failure mapping', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns the recorded outcome when the intent already exists', async () => {
    (lookupTransition as jest.Mock).mockResolvedValue({ outcome: 'APPLIED' });
    const { store: s, prisma } = store();
    await expect(s.transition(req, null)).resolves.toEqual({
      outcome: 'APPLIED',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('maps pre-commit failures without reconciling', async () => {
    (lookupTransition as jest.Mock).mockResolvedValue(null);
    const { store: s, prisma } = store();
    prisma.$transaction.mockRejectedValue(new Error('x'));
    (isPreCommitFailure as jest.Mock).mockReturnValueOnce('UNAVAILABLE');
    await expect(s.transition(req, null)).resolves.toEqual({
      outcome: 'UNAVAILABLE',
    });
    (isPreCommitFailure as jest.Mock).mockReturnValueOnce('SEQUENCE_TAKEN');
    await expect(s.transition(req, null)).resolves.toEqual({
      outcome: 'REFUSED',
      code: 'SEQUENCE_TAKEN',
    });
  });

  it('re-reads an intent conflict, else refuses it', async () => {
    const { store: s, prisma } = store();
    prisma.$transaction.mockRejectedValue(new Error('x'));
    (isPreCommitFailure as jest.Mock).mockReturnValue('INTENT_CONFLICT');
    (lookupTransition as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ outcome: 'APPLIED' });
    await expect(s.transition(req, null)).resolves.toEqual({
      outcome: 'APPLIED',
    });
    (lookupTransition as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    await expect(s.transition(req, null)).resolves.toEqual({
      outcome: 'REFUSED',
      code: 'INTENT_CONFLICT',
    });
  });

  it('reconciles an unknown failure, and is indeterminate when it cannot', async () => {
    const { store: s, prisma } = store();
    prisma.$transaction.mockRejectedValue(new Error('x'));
    (isPreCommitFailure as jest.Mock).mockReturnValue(null);
    (lookupTransition as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ outcome: 'APPLIED' });
    await expect(s.transition(req, null)).resolves.toEqual({
      outcome: 'APPLIED',
    });
    (lookupTransition as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    await expect(s.transition(req, null)).resolves.toEqual({
      outcome: 'INDETERMINATE',
      intent_id: 'i1',
    });
    (lookupTransition as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error('db down'));
    await expect(s.transition(req, null)).resolves.toEqual({
      outcome: 'INDETERMINATE',
      intent_id: 'i1',
    });
  });
});
