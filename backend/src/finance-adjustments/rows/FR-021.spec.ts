import { FinanceSettlementsService } from '../finance-settlements.service';
import { SETTLEMENT_NAMESPACE } from '../dto/finance-adjustments-settlement.dto';
import {
  prismaMock,
  principal,
  settlementDto,
  settlementRow,
  INVOICE,
  STUDENT,
} from './row-fixtures';

function ready() {
  const prisma = prismaMock();
  prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
  prisma.student_guardians.findFirst.mockResolvedValue({ id: 'g' });
  prisma.ledger_settlements.create.mockResolvedValue(settlementRow());
  return prisma;
}

describe('FR-021 manual settlement with provenance, separate namespaces and no provider state', () => {
  it('cash and bank own separate reference namespaces', () => {
    expect(SETTLEMENT_NAMESPACE.cash).not.toBe(SETTLEMENT_NAMESPACE.bank);
  });

  it('refuses a namespace that does not belong to the kind before any write', async () => {
    const prisma = ready();
    await expect(
      new FinanceSettlementsService(prisma as never).record(
        principal(),
        settlementDto({ reference_namespace: 'bank_reference' }),
      ),
    ).rejects.toMatchObject({ status: 422 });
    expect(prisma.ledger_settlements.create).not.toHaveBeenCalled();
  });

  it('refuses a payer unrelated to the learner and a wrong-currency obligation', async () => {
    const prisma = ready();
    prisma.student_guardians.findFirst.mockResolvedValue(null);
    const svc = new FinanceSettlementsService(prisma as never);
    await expect(
      svc.record(principal(), settlementDto()),
    ).rejects.toMatchObject({ status: 422 });
    prisma.student_guardians.findFirst.mockResolvedValue({ id: 'g' });
    prisma.invoices.findFirst.mockResolvedValue({
      student_id: STUDENT,
      currency: 'UGX',
      status: 'issued',
    });
    await expect(
      svc.record(
        principal(),
        settlementDto({ proposed_obligation_id: INVOICE }),
      ),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('keeps settled value visibly unallocated and exposes no provider field', async () => {
    const res = await new FinanceSettlementsService(ready() as never).record(
      principal(),
      settlementDto(),
    );
    expect(res.unallocated).toEqual(res.money);
    expect(
      Object.keys(res).some((k) => /provider|gateway|status/.test(k)),
    ).toBe(false);
  });
});
