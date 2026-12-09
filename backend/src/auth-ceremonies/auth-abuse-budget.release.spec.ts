/** INV-SEC-123: a failed durable give-back is the generic unavailable outcome. */
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { AuthAbuseBudgetService } from './auth-abuse-budget.service';

describe('AuthAbuseBudgetService.release', () => {
  it('rejects with the generic unavailable outcome when the store fails', async () => {
    const prisma = new PrismaService();
    jest
      .spyOn(prisma, '$executeRaw')
      .mockRejectedValue(new Error('connection reset'));
    await expect(
      new AuthAbuseBudgetService(prisma).release([
        { budgetKey: 'k'.repeat(40), windowStart: new Date(0) },
      ]),
    ).rejects.toMatchObject({ code: ErrorCode.AUTH_CEREMONY_UNAVAILABLE });
  });
});
