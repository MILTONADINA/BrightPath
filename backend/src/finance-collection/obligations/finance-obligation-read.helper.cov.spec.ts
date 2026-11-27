import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  listBatchItems,
  loadScopedBatch,
} from './finance-obligation-read.helper';

describe('obligation read gaps', () => {
  it('refuses a batch outside the caller schools', async () => {
    const db = {
      finance_obligation_batches: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    await expect(
      loadScopedBatch(
        db as never,
        't1',
        { tenantWide: false, organizationIds: ['org-1'] } as never,
        'batch-1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('projects an item amount as fixed decimal text', async () => {
    const db = {
      finance_obligation_batch_items: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'item-1',
            sequence: 1,
            item_intent_id: 'intent-1',
            student_id: 'student-1',
            outcome: 'issued',
            refusal_reason: null,
            invoice_id: 'inv-1',
            amount: new Prisma.Decimal('10.5'),
            currency: 'KES',
          },
        ]),
      },
    };
    const page = await listBatchItems(
      db as never,
      't1',
      { id: 'batch-1', organization_id: 'org-1' },
      {},
    );
    expect(page.data[0]).toMatchObject({
      amount: '10.50',
      currency: 'KES',
      outcome: 'issued',
    });
  });
});
