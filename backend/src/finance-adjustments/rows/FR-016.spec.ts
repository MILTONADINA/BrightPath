import { AidAwardsService } from '../aid-awards.service';
import {
  prismaMock,
  principal,
  INTENT,
  INVOICE,
  STUDENT,
  SCHOOL,
} from './row-fixtures';
import { DECISION, decisionRow } from './aid-fixtures';

const dto = {
  intent_id: INTENT,
  decision_id: DECISION,
  obligation_id: INVOICE,
  amount: '300.00',
  currency: 'KES',
};

function setup(redeemed: bigint) {
  const prisma = prismaMock();
  prisma.$queryRaw.mockResolvedValue([{ id: DECISION }]);
  prisma.aid_decisions.findFirst.mockResolvedValue(decisionRow());
  prisma.invoices.findFirst.mockResolvedValue({
    id: INVOICE,
    students: { organization_id: SCHOOL },
    total_amount: '1000.00',
    amount_paid: '0.00',
    student_id: STUDENT,
    currency: 'KES',
    status: 'issued',
  });
  prisma.aid_credits.aggregate.mockResolvedValue({
    _sum: { amount_minor: redeemed },
  });
  prisma.aid_credits.create.mockResolvedValue({ id: 'c', request_digest: 'x' });
  return prisma;
}

describe('FR-016 one exact aid credit within award headroom; never a payment or balance edit', () => {
  it('applies a credit as its own fact and never touches invoices or payments', async () => {
    const prisma = setup(0n);
    await new AidAwardsService(prisma as never).applyCredit(principal(), dto);
    expect(prisma.aid_credits.create).toHaveBeenCalledTimes(1);
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('refuses a credit over the remaining award headroom', async () => {
    const prisma = setup(30000n);
    await expect(
      new AidAwardsService(prisma as never).applyCredit(principal(), dto),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('refuses a wrong currency', async () => {
    const prisma = setup(0n);
    await expect(
      new AidAwardsService(prisma as never).applyCredit(principal(), {
        ...dto,
        currency: 'UGX',
        amount: '300',
      }),
    ).rejects.toMatchObject({ status: 422 });
  });
});
