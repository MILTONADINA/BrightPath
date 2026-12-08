/**
 * `runTransition` (ReleaseAuthorityStore.transition): replay by intent, one
 * serializable transaction, typed failure mapping, and ADR-007 Amendment 4
 * ruling R1: the operator's step-up is spent as the first statement of the
 * transition's transaction, or in its own transaction before a replay.
 */
import { runTransition } from './release-authority-store-transition.helper';
import { isPreCommitFailure } from './release-authority-transition.helper';

jest.mock('./release-authority-transition.helper', () => ({
  ...jest.requireActual('./release-authority-transition.helper'),
  isPreCommitFailure: jest.fn(),
  transitionRequestDigest: jest.fn(() => 'digest-1'),
}));

const req = { intent_id: 'i1' } as never;
const AUDIT = {
  request_digest: 'digest-1',
  action: 'TRANSITION',
  to_state: 'ENABLED',
  generation: 3n,
  effect_id: 'e1',
};
const REPLAYED = {
  outcome: 'REPLAYED',
  state: 'ENABLED',
  generation: 3n,
  effect_id: 'e1',
};

function prisma() {
  const tx = { marker: 'tx' };
  return {
    tx,
    release_authority_audit: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  };
}

describe('runTransition failure mapping', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns the recorded outcome when the intent already exists', async () => {
    const p = prisma();
    p.release_authority_audit.findUnique.mockResolvedValue(AUDIT);
    await expect(runTransition(p as never, req, null)).resolves.toEqual(
      REPLAYED,
    );
    expect(p.$transaction).not.toHaveBeenCalled();
  });

  it('maps pre-commit failures without reconciling', async () => {
    const p = prisma();
    p.release_authority_audit.findUnique.mockResolvedValue(null);
    p.$transaction.mockRejectedValue(new Error('x'));
    (isPreCommitFailure as jest.Mock).mockReturnValueOnce('UNAVAILABLE');
    await expect(runTransition(p as never, req, null)).resolves.toEqual({
      outcome: 'UNAVAILABLE',
    });
    (isPreCommitFailure as jest.Mock).mockReturnValueOnce('SEQUENCE_ROLLBACK');
    await expect(runTransition(p as never, req, null)).resolves.toEqual({
      outcome: 'REFUSED',
      code: 'SEQUENCE_ROLLBACK',
    });
  });

  it('re-reads an intent conflict, else refuses it', async () => {
    const p = prisma();
    p.$transaction.mockRejectedValue(new Error('x'));
    (isPreCommitFailure as jest.Mock).mockReturnValue('INTENT_CONFLICT');
    p.release_authority_audit.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(AUDIT);
    await expect(runTransition(p as never, req, null)).resolves.toEqual(
      REPLAYED,
    );
    p.release_authority_audit.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    await expect(runTransition(p as never, req, null)).resolves.toEqual({
      outcome: 'REFUSED',
      code: 'INTENT_CONFLICT',
    });
  });

  it('reconciles an unknown failure, and is indeterminate when it cannot', async () => {
    const p = prisma();
    p.$transaction.mockRejectedValue(new Error('x'));
    (isPreCommitFailure as jest.Mock).mockReturnValue(null);
    p.release_authority_audit.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(AUDIT);
    await expect(runTransition(p as never, req, null)).resolves.toEqual(
      REPLAYED,
    );
    p.release_authority_audit.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    await expect(runTransition(p as never, req, null)).resolves.toEqual({
      outcome: 'INDETERMINATE',
      intent_id: 'i1',
    });
    p.release_authority_audit.findUnique
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error('db down'));
    await expect(runTransition(p as never, req, null)).resolves.toEqual({
      outcome: 'INDETERMINATE',
      intent_id: 'i1',
    });
  });
});

describe('runTransition step-up consumption (ruling R1)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('a replay spends the step-up in its own transaction, or refuses', async () => {
    const p = prisma();
    p.release_authority_audit.findUnique.mockResolvedValue(AUDIT);
    p.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) =>
      fn(p.tx),
    );
    const consume = jest.fn().mockResolvedValueOnce(true);
    await expect(
      runTransition(p as never, req, null, undefined, consume),
    ).resolves.toEqual(REPLAYED);
    expect(consume).toHaveBeenCalledWith(p.tx);
    consume.mockResolvedValueOnce(false);
    await expect(
      runTransition(p as never, req, null, undefined, consume),
    ).resolves.toEqual({
      outcome: 'REFUSED',
      code: 'OPERATOR_SESSION_REQUIRED',
    });
  });

  it('an unspendable step-up rolls the transition back before any statement of its own', async () => {
    const p = prisma();
    p.release_authority_audit.findUnique.mockResolvedValue(null);
    const order: string[] = [];
    const tx = {
      release_authority_activations: {
        findUnique: jest.fn(() => {
          order.push('activation');
          return null;
        }),
      },
    };
    p.$transaction.mockImplementation(async (fn: (t: unknown) => unknown) =>
      fn(tx),
    );
    (isPreCommitFailure as jest.Mock).mockImplementation(
      jest.requireActual('./release-authority-transition.helper')
        .isPreCommitFailure,
    );
    const consume = jest.fn(async () => {
      order.push('consume');
      return false;
    });
    await expect(
      runTransition(p as never, req, null, undefined, consume),
    ).resolves.toEqual({
      outcome: 'REFUSED',
      code: 'OPERATOR_SESSION_REQUIRED',
    });
    expect(order).toEqual(['consume']);
    consume.mockImplementationOnce(async () => {
      order.push('consume');
      return true;
    });
    await expect(
      runTransition(p as never, req, null, undefined, consume),
    ).resolves.toEqual({ outcome: 'REFUSED', code: 'NOT_ADMITTED' });
    expect(order).toEqual(['consume', 'consume', 'activation']);
  });
});
