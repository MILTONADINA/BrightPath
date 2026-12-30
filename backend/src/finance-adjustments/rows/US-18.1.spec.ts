import { Prisma } from '@prisma/client';
import { FinanceSettlementsService } from '../finance-settlements.service';
import { semanticDigest } from '../finance-adjustments-intent.helper';
import {
  prismaMock,
  principal,
  settlementDto,
  settlementRow,
  STUDENT,
} from './row-fixtures';

function uniqueViolation() {
  return new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

describe('US-18.1 record an approved cash or bank settlement exactly once', () => {
  it('a replay under the same intent returns the committed settlement', async () => {
    const prisma = prismaMock();
    const digest = semanticDigest(principal(), settlementDto());
    prisma.ledger_settlements.findFirst.mockResolvedValue(
      settlementRow({ request_digest: digest }),
    );
    const res = await new FinanceSettlementsService(prisma as never).record(
      principal(),
      settlementDto(),
    );
    expect(res.replayed).toBe(true);
    expect(prisma.ledger_settlements.create).not.toHaveBeenCalled();
  });

  it('altered fields on replay cannot overwrite the committed record', async () => {
    const prisma = prismaMock();
    prisma.ledger_settlements.findFirst.mockResolvedValue(
      settlementRow({
        request_digest: semanticDigest(principal(), settlementDto()),
      }),
    );
    await expect(
      new FinanceSettlementsService(prisma as never).record(
        principal(),
        settlementDto({ amount: '9999.00' }),
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('a concurrent second submission reusing the reference yields one effect and a 409', async () => {
    const prisma = prismaMock();
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    prisma.student_guardians.findFirst.mockResolvedValue({ id: 'g' });
    prisma.ledger_settlements.create.mockRejectedValue(uniqueViolation());
    await expect(
      new FinanceSettlementsService(prisma as never).record(
        principal(),
        settlementDto(),
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('the response carries no provider-success state', async () => {
    const prisma = prismaMock();
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    prisma.student_guardians.findFirst.mockResolvedValue({ id: 'g' });
    prisma.ledger_settlements.create.mockResolvedValue(settlementRow());
    const res = await new FinanceSettlementsService(prisma as never).record(
      principal(),
      settlementDto({ kind: 'bank', reference_namespace: 'bank_reference' }),
    );
    expect(JSON.stringify(res)).not.toMatch(/provider|completed|success/i);
  });
});
