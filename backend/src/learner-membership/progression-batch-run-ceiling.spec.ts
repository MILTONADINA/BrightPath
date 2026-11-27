import { PayloadTooLargeException } from '@nestjs/common';
import { ProgressionBatchService } from './progression-batch.service';
import { applyBatchItem } from './progression-batch-item.helper';

jest.mock('./progression-batch-item.helper', () => ({
  ...jest.requireActual('./progression-batch-item.helper'),
  applyBatchItem: jest.fn(async () => undefined),
}));

const scope = { tenantId: 't1', organizationId: 'org-1', actorId: 'actor-1' };
const CEILING = 200_000;

/**
 * INV-TRUTH-006: a batch run remembers every attempted item id, so a pending
 * set that never drains must stop at the shared throwing ceiling instead of
 * growing that set without bound, and nothing past the ceiling is applied.
 */
describe('progression batch run materialisation ceiling', () => {
  it('stops a resume one chunk past the ceiling with 413 after exactly ceiling attempts', async () => {
    // One chunk more pending items than the ceiling; the report read sees none.
    let next = 0;
    const findMany = jest.fn(
      async (args: { take: number; where: { outcome?: null } }) => {
        if (args.where.outcome !== null) return [];
        const length = Math.max(
          0,
          Math.min(args.take, CEILING + args.take - next),
        );
        return Array.from({ length }, () => {
          next += 1;
          return {
            id: `i${next}`,
            item_intent_id: `k${next}`,
            decision_id: `d${next}`,
          };
        });
      },
    );
    const prisma = {
      progression_batches: {
        findFirst: jest.fn(async () => ({ id: 'b1' })),
        updateMany: jest.fn(),
      },
      progression_batch_items: { findMany },
    };
    const scopes = { resolve: jest.fn(async () => scope) };
    const service = new ProgressionBatchService(
      prisma as never,
      scopes as never,
    );

    await expect(service.resume('t1', 'actor-1', 'b1')).rejects.toBeInstanceOf(
      PayloadTooLargeException,
    );
    expect(applyBatchItem).toHaveBeenCalledTimes(CEILING);
    expect(prisma.progression_batches.updateMany).not.toHaveBeenCalled();
    expect(findMany.mock.calls[0][0]).toMatchObject({
      where: {
        tenant_id: 't1',
        organization_id: 'org-1',
        batch_id: 'b1',
        outcome: null,
      },
    });
  });
});
