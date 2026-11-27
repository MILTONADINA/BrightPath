import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import {
  ictSemanticDigest,
  requireIctIdempotencyKey,
  runIctIntent,
} from './ict-intent.helper';

const ref = {
  tenantId: 'tenant-test-1',
  organizationId: 'org-test-1',
  actorId: 'actor-1',
  intentId: 'idem-test-1',
  operation: 'ict.service.create' as const,
  digest: 'digest-a',
};

describe('ict intent helper', () => {
  it('digests sorted keys, skips undefined, and walks arrays', () => {
    const a = ictSemanticDigest({
      z: 1,
      intent_id: 'skip-me',
      a: undefined,
      list: [{ b: 2, a: 1 }],
    });
    const b = ictSemanticDigest({ list: [{ a: 1, b: 2 }], z: 1 });
    expect(a).toBe(b);
    expect(a).toHaveLength(64);
  });

  it('requires a printable idempotency key and accepts the legacy header', () => {
    expect(requireIctIdempotencyKey(undefined, 'idem-test-1')).toBe(
      'idem-test-1',
    );
    expect(() => requireIctIdempotencyKey('short')).toThrow(
      BadRequestException,
    );
    expect(() => requireIctIdempotencyKey()).toThrow(BadRequestException);
  });

  it('replays, conflicts, and recovers a unique-key race', async () => {
    const prior = {
      operation: ref.operation,
      organization_id: ref.organizationId,
      created_by: ref.actorId,
      intent_digest: ref.digest,
      resource_id: 'res-1',
    };
    const prisma = {
      ict_admin_intents: { findFirst: jest.fn().mockResolvedValue(prior) },
      $transaction: jest.fn(),
    };
    const replay = jest.fn().mockResolvedValue({ id: 'res-1' });
    await expect(
      runIctIntent(prisma as never, ref, jest.fn(), replay),
    ).resolves.toEqual({ id: 'res-1' });
    expect(replay).toHaveBeenCalledWith('res-1');

    prisma.ict_admin_intents.findFirst.mockResolvedValueOnce({
      ...prior,
      intent_digest: 'other',
    });
    await expect(
      runIctIntent(prisma as never, ref, jest.fn(), replay),
    ).rejects.toBeInstanceOf(DomainException);

    prisma.ict_admin_intents.findFirst.mockResolvedValueOnce(null);
    const effect = jest
      .fn()
      .mockResolvedValue({ resourceId: 'res-2', result: { id: 'res-2' } });
    prisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          ict_admin_intents: { create: jest.fn().mockResolvedValue({}) },
        };
        return fn(tx);
      },
    );
    await expect(
      runIctIntent(prisma as never, ref, effect, replay),
    ).resolves.toEqual({ id: 'res-2' });

    prisma.ict_admin_intents.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(undefined);
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { target: ['intent'] },
      }),
    );
    await expect(
      runIctIntent(prisma as never, ref, effect, replay),
    ).rejects.toBeInstanceOf(DomainException);

    prisma.ict_admin_intents.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(prior);
    prisma.$transaction.mockRejectedValueOnce(new Error('other'));
    await expect(
      runIctIntent(prisma as never, ref, effect, replay),
    ).rejects.toThrow('other');
  });
});
