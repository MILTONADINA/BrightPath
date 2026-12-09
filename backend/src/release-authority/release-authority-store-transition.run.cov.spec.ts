/**
 * `runTransition` (ReleaseAuthorityStore.transition): replay by intent, one
 * serializable transaction, typed failure mapping, and ADR-007 Amendment 4
 * ruling R1: the operator's step-up is spent as the first statement of the
 * transition's transaction, or in its own transaction before a replay.
 */
import { runTransition } from './release-authority-store-transition.helper';
import { isPreCommitFailure } from './release-authority-transition.helper';
import type { TransitionRequest } from './release-authority-transition.helper';
import { unitPrisma } from '../auth/role-grants/role-grants.spec-helper';
import { runAdmission } from './release-authority-admission-run.helper';
import { ReleaseAuthorityControlStore } from './release-authority-control-store.service';
import { practiceWorld } from './testing/practice-flow.fixtures';
import * as revocation from './release-authority-revocation.helper';
import * as cohort from './release-authority-cohort-change.helper';

jest.mock('./release-authority-transition.helper', () => ({
  ...jest.requireActual('./release-authority-transition.helper'),
  isPreCommitFailure: jest.fn(),
  transitionRequestDigest: jest.fn(() => 'digest-1'),
}));

const req: TransitionRequest = {
  intent_id: 'i1',
  target_key: 'target-1',
  manifest_digest: 'manifest-1',
  from: 'STAGED',
  to: 'ENABLED',
  expected_row_version: 1,
  request_id: 'r1',
  actor_ref: 'owner-1',
};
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
  const client = unitPrisma();
  const findUnique = jest.fn();
  const transaction = jest.fn();
  jest
    .spyOn(client.release_authority_audit, 'findUnique')
    .mockImplementation(findUnique);
  jest.spyOn(client, '$transaction').mockImplementation(transaction);
  return {
    client,
    tx: client,
    release_authority_audit: { findUnique },
    $transaction: transaction,
  };
}

describe('runTransition failure mapping', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns the recorded outcome when the intent already exists', async () => {
    const p = prisma();
    p.release_authority_audit.findUnique.mockResolvedValue(AUDIT);
    await expect(runTransition(p.client, req, null)).resolves.toEqual(REPLAYED);
    expect(p.$transaction).not.toHaveBeenCalled();
  });

  it('maps pre-commit failures without reconciling', async () => {
    const p = prisma();
    p.release_authority_audit.findUnique.mockResolvedValue(null);
    p.$transaction.mockRejectedValue(new Error('x'));
    jest.mocked(isPreCommitFailure).mockReturnValueOnce('UNAVAILABLE');
    await expect(runTransition(p.client, req, null)).resolves.toEqual({
      outcome: 'UNAVAILABLE',
    });
    jest.mocked(isPreCommitFailure).mockReturnValueOnce('SEQUENCE_ROLLBACK');
    await expect(runTransition(p.client, req, null)).resolves.toEqual({
      outcome: 'REFUSED',
      code: 'SEQUENCE_ROLLBACK',
    });
  });

  it('re-reads an intent conflict, else refuses it', async () => {
    const p = prisma();
    p.$transaction.mockRejectedValue(new Error('x'));
    jest.mocked(isPreCommitFailure).mockReturnValue('INTENT_CONFLICT');
    p.release_authority_audit.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(AUDIT);
    await expect(runTransition(p.client, req, null)).resolves.toEqual(REPLAYED);
    p.release_authority_audit.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    await expect(runTransition(p.client, req, null)).resolves.toEqual({
      outcome: 'REFUSED',
      code: 'INTENT_CONFLICT',
    });
  });

  it('reconciles an unknown failure, and is indeterminate when it cannot', async () => {
    const p = prisma();
    p.$transaction.mockRejectedValue(new Error('x'));
    jest.mocked(isPreCommitFailure).mockReturnValue(null);
    p.release_authority_audit.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(AUDIT);
    await expect(runTransition(p.client, req, null)).resolves.toEqual(REPLAYED);
    p.release_authority_audit.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    await expect(runTransition(p.client, req, null)).resolves.toEqual({
      outcome: 'INDETERMINATE',
      intent_id: 'i1',
    });
    p.release_authority_audit.findUnique
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error('db down'));
    await expect(runTransition(p.client, req, null)).resolves.toEqual({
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
      runTransition(p.client, req, null, undefined, consume),
    ).resolves.toEqual(REPLAYED);
    expect(consume).toHaveBeenCalledWith(p.tx);
    consume.mockResolvedValueOnce(false);
    await expect(
      runTransition(p.client, req, null, undefined, consume),
    ).resolves.toEqual({
      outcome: 'REFUSED',
      code: 'OPERATOR_SESSION_REQUIRED',
    });
  });

  it('an unspendable step-up rolls the transition back before any statement of its own', async () => {
    const p = prisma();
    p.release_authority_audit.findUnique.mockResolvedValue(null);
    const order: string[] = [];
    const tx = unitPrisma();
    jest
      .spyOn(tx.release_authority_activations, 'findUnique')
      .mockImplementation(
        jest.fn(() => {
          order.push('activation');
          return null;
        }),
      );
    p.$transaction.mockImplementation(async (fn: (t: unknown) => unknown) =>
      fn(tx),
    );
    jest
      .mocked(isPreCommitFailure)
      .mockImplementation(
        jest.requireActual('./release-authority-transition.helper')
          .isPreCommitFailure,
      );
    const consume = jest.fn(async () => {
      order.push('consume');
      return false;
    });
    await expect(
      runTransition(p.client, req, null, undefined, consume),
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
      runTransition(p.client, req, null, undefined, consume),
    ).resolves.toEqual({ outcome: 'REFUSED', code: 'NOT_ADMITTED' });
    expect(order).toEqual(['consume', 'consume', 'activation']);
  });
});

describe('admission and control-store spend boundaries (ruling R1)', () => {
  const ctx = practiceWorld().context();

  it.each(['ADMIT', 'ADMIT_ARTIFACT'] as const)(
    '%s: a false consumer prevents both replay lookup and admission effects',
    async (action) => {
      const p = prisma();
      p.$transaction.mockImplementation(
        async (fn: (tx: typeof p.tx) => unknown) => fn(p.tx),
      );
      const consume = jest.fn().mockResolvedValue(false);
      const body = jest.fn().mockResolvedValue({
        outcome: 'ADMITTED',
        manifest_digest: 'm',
        receipt_digest: 'r',
      });
      await expect(
        runAdmission(
          p.client,
          ctx,
          'bytes',
          {
            intent_id: 'admission-i',
            request_id: 'admission-r',
            actor_ref: 'owner',
          },
          action,
          body,
          consume,
        ),
      ).resolves.toEqual({
        outcome: 'REFUSED',
        findings: ['OPERATOR_SESSION_REQUIRED'],
      });
      expect(consume).toHaveBeenCalledWith(p.tx);
      expect(p.release_authority_audit.findUnique).not.toHaveBeenCalled();
      expect(body).not.toHaveBeenCalled();
    },
  );

  it.each(['revocation', 'cohort'] as const)(
    '%s: a false consumer prevents the durable effect',
    async (kind) => {
      const p = prisma();
      p.$transaction.mockImplementation(
        async (fn: (tx: typeof p.tx) => unknown) => fn(p.tx),
      );
      const revoke = jest
        .spyOn(revocation, 'commitRevocation')
        .mockResolvedValue({ outcome: 'REFUSED', code: 'effect-entered' });
      const change = jest
        .spyOn(cohort, 'commitCohortChange')
        .mockResolvedValue({ outcome: 'REFUSED', code: 'effect-entered' });
      try {
        const consume = jest.fn().mockResolvedValue(false);
        const store = new ReleaseAuthorityControlStore(p.client);
        const result =
          kind === 'revocation'
            ? await store.revokeKey('bytes', ctx, 'owner', consume)
            : await store.changeCohort('bytes', '[]', ctx, 'owner', consume);
        expect(result).toEqual({
          outcome: 'REFUSED',
          code: 'OPERATOR_SESSION_REQUIRED',
        });
        expect(consume).toHaveBeenCalledWith(p.tx);
        expect(revoke).not.toHaveBeenCalled();
        expect(change).not.toHaveBeenCalled();
      } finally {
        revoke.mockRestore();
        change.mockRestore();
      }
    },
  );
});
