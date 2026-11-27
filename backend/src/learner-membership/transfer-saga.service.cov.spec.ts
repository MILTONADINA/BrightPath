import { ErrorCode } from '../common/errors/error-codes';
import { TransferSagaService } from './transfer-saga.service';

const scope = {
  tenantId: 't1',
  organizationId: 'org-1',
  actorId: 'actor-1',
  capability: 'transfer.out.issue',
};

describe('transfer saga gaps', () => {
  it('refuses a reused open intent', async () => {
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(0),
      transfer_sagas: {
        findFirst: jest.fn().mockResolvedValue({
          id: 's1',
          organization_id: 'org-1',
          request_digest: 'other',
          direction: 'out',
          state: 'requested',
          learner_id: null,
          counterpart_ref: 'school-b',
          created_at: new Date('2026-11-01T00:00:00Z'),
        }),
      },
    };
    const prisma = {
      $transaction: jest.fn(
        async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
      ),
    };
    const service = new TransferSagaService(
      prisma as never,
      {
        resolve: jest.fn().mockResolvedValue(scope),
      } as never,
    );
    await expect(
      service.open('t1', 'actor-1', {
        direction: 'out',
        counterpart_ref: 'school-b',
        intent_id: '00000000-0000-4000-8000-0000000000a2',
        learner_id: '00000000-0000-4000-8000-0000000000a3',
      } as never),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
  });

  it('refuses the next stage when the direction capability is not held in the leaf', async () => {
    const prisma = {
      transfer_sagas: {
        findFirst: jest.fn().mockResolvedValue({
          id: 's1',
          direction: 'out',
          state: 'requested',
          learner_id: null,
          counterpart_ref: 'school-b',
          created_at: new Date('2026-11-01T00:00:00Z'),
        }),
      },
    };
    const service = new TransferSagaService(
      prisma as never,
      {
        resolveAny: jest.fn().mockResolvedValue(scope),
        holdsInLeaf: jest.fn().mockResolvedValue(false),
      } as never,
    );
    await expect(
      service.sagaScope('t1', 'actor-1', 's1'),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    });
    expect(prisma.transfer_sagas.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 's1',
          tenant_id: 't1',
          organization_id: 'org-1',
        }),
      }),
    );
  });
});
