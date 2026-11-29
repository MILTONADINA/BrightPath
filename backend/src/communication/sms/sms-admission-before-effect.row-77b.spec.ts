import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';
import { SmsSenderService } from './sms-sender.service';

// Feature 73 FR-017 / feature 55 FR-001 (triage row 77 part b): an installed
// SMS provider client never opens an ungoverned send. Admission is decided
// before the budget lock, before any row and before the provider call.
describe('SMS initiation admission before effect (row 77b)', () => {
  it('refuses with PROVIDER.OPERATION.NOT_ADMITTED and touches nothing when no gate is bound', async () => {
    const touched: string[] = [];
    const prisma = new Proxy(
      {},
      {
        get: (_t, property) => {
          touched.push(String(property));
          throw new Error('database touched before admission');
        },
      },
    ) as unknown as PrismaService;
    const send = jest.fn();
    const service = new SmsSenderService(
      prisma,
      {} as never,
      {} as never,
      undefined,
    );
    service.africastalking = { SMS: { send } } as never;
    const error = await service
      .sendSms(
        [{ phone: '+254700000000' } as never],
        'hello',
        undefined,
        't1',
        {
          channel: 'sms',
        } as never,
      )
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).getResponse()).toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
    });
    expect(send).not.toHaveBeenCalled();
    expect(touched).toEqual([]);
  });
});
