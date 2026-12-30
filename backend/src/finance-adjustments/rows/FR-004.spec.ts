import { writeFinanceAdjustmentsAudit } from '../finance-adjustments-intent.helper';
import { FinanceSettlementsService } from '../finance-settlements.service';
import {
  prismaMock,
  principal,
  settlementDto,
  settlementRow,
  INTENT,
} from './row-fixtures';

describe('FR-004 atomic audit with opaque identifiers only', () => {
  it('writes the audit fact through the same transaction client as the effect', async () => {
    const prisma = prismaMock();
    prisma.students.findFirst.mockResolvedValue({ id: 's' });
    prisma.student_guardians.findFirst.mockResolvedValue({ id: 'g' });
    prisma.ledger_settlements.create.mockResolvedValue(settlementRow());
    await new FinanceSettlementsService(prisma as never).record(
      principal(),
      settlementDto(),
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('carries only opaque ids: no amount, reference, payer or evidence', async () => {
    const prisma = prismaMock();
    await writeFinanceAdjustmentsAudit(
      prisma as never,
      principal(),
      'finance.settlement.recorded',
      'ledger_settlement',
      'r1',
      INTENT,
    );
    const changes = prisma.audit_logs.create.mock.calls[0][0].data.changes;
    expect(Object.keys(changes).sort()).toEqual([
      'intent_id',
      'operation_id',
      'organization_id',
    ]);
  });
});
