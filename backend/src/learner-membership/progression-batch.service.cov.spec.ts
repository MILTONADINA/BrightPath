import { ErrorCode } from '../common/errors/error-codes';
import { ProgressionBatchService } from './progression-batch.service';

const scope = { tenantId: 't1', organizationId: 'org-1', actorId: 'actor-1' };

describe('progression batch list and replay', () => {
  it('pages a school batch list and returns a cursor', async () => {
    const prisma = {
      progression_batches: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'b1',
            status: 'completed',
            item_count: 1,
            created_at: new Date('2026-11-01T00:00:00Z'),
          },
          {
            id: 'b2',
            status: 'interrupted',
            item_count: 2,
            created_at: new Date('2026-11-02T00:00:00Z'),
          },
        ]),
      },
    };
    const scopes = { resolve: jest.fn().mockResolvedValue(scope) };
    const service = new ProgressionBatchService(
      prisma as never,
      scopes as never,
    );
    const page = await service.list('t1', 'actor-1', { limit: 1 });
    expect(page.next_cursor).toBe('b1');
    expect(page.complete).toBe(false);
    expect(page.data[0].created_at).toBe('2026-11-01T00:00:00.000Z');
    expect(prisma.progression_batches.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 't1',
          organization_id: 'org-1',
        }),
        take: 2,
      }),
    );
  });

  it('refuses a reused batch intent whose digest differs', async () => {
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(0),
      progression_batches: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'b1',
          organization_id: 'org-1',
          request_digest: 'other-digest',
        }),
      },
    };
    const prisma = {
      $transaction: jest.fn(
        async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
      ),
    };
    const scopes = { resolve: jest.fn().mockResolvedValue(scope) };
    const service = new ProgressionBatchService(
      prisma as never,
      scopes as never,
    );
    await expect(
      service.create('t1', 'actor-1', {
        intent_id: '00000000-0000-4000-8000-0000000000e1',
        items: [
          {
            decision_id: '00000000-0000-4000-8000-0000000000e2',
            item_intent_id: '00000000-0000-4000-8000-0000000000e3',
          },
        ],
      } as never),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
  });
});
