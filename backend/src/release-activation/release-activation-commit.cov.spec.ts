import { Prisma } from '@prisma/client';
import {
  commitReleaseTransition,
  recordReleaseTransitionFailure,
} from './release-activation-commit.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

const input: any = {
  profileId: 'p1',
  manifestDigest: 'd',
  manifestSequence: 1n,
  fromState: 'DISABLED',
  toState: 'ENABLED',
  receiptRef: 'r',
  intentId: 'i',
  actorId: 'a',
  signers: ['s'],
  current: null,
};

function prismaFailing(error: unknown): any {
  return { $transaction: jest.fn().mockRejectedValue(error) };
}

describe('commitReleaseTransition error mapping', () => {
  const known = (code: string) =>
    new Prisma.PrismaClientKnownRequestError('x', {
      code,
      clientVersion: 'test',
    });

  it.each(['P2002', 'P2034'])('maps %s to a state conflict', async (code) => {
    await expect(
      commitReleaseTransition(prismaFailing(known(code)), input),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_ACTIVATION_STATE_CONFLICT,
    });
  });

  it('rethrows other Prisma errors and domain errors unchanged', async () => {
    const other = known('P2025');
    await expect(
      commitReleaseTransition(prismaFailing(other), input),
    ).rejects.toBe(other);
    const dom = new DomainException(ErrorCode.RELEASE_OPERATION_DISABLED, 'no');
    await expect(
      commitReleaseTransition(prismaFailing(dom), input),
    ).rejects.toBe(dom);
    const plain = new Error('boom');
    await expect(
      commitReleaseTransition(prismaFailing(plain), input),
    ).rejects.toBe(plain);
  });
});

describe('recordReleaseTransitionFailure', () => {
  const failure: any = {
    profileId: 'p1',
    manifestDigest: 'd',
    committedState: 'ENABLED',
    requestedState: 'DISABLED',
    receiptRef: 'r',
    intentId: 'i',
    actorId: 'a',
    failureCode: 'X.Y',
  };
  it('records a REJECTED receipt', async () => {
    const create = jest.fn().mockResolvedValue({});
    await recordReleaseTransitionFailure(
      { release_receipts: { create } } as any,
      failure,
    );
    expect(create.mock.calls[0][0].data).toMatchObject({
      outcome: 'REJECTED',
      failure_code: 'X.Y',
      from_state: 'ENABLED',
    });
  });
  it('swallows a write failure so the original denial is not masked', async () => {
    const create = jest.fn().mockRejectedValue(new Error('db down'));
    await expect(
      recordReleaseTransitionFailure(
        { release_receipts: { create } } as any,
        failure,
      ),
    ).resolves.toBeUndefined();
  });
});
