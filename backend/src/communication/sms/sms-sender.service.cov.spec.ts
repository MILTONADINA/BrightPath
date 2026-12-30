import { SmsSenderService } from './sms-sender.service';
import { withSmsBudgetLock } from './sms-budget-lock.helper';

jest.mock('./sms-budget-lock.helper', () => ({
  withSmsBudgetLock: jest.fn(async (_prisma, _tenant, _state, onError) =>
    onError(new Error('lock')),
  ),
}));

describe('SmsSenderService budget lock failure', () => {
  it('maps a lock failure onto every recipient', async () => {
    const service = new SmsSenderService({} as never, {} as never, {} as never);
    service.africastalking = null;
    const results = await service.sendSms(
      [
        { phone: '1', name: 'a' },
        { phone: '2', name: 'b' },
      ],
      'hello',
      undefined,
      'tenant-a',
    );
    expect(results).toEqual([
      { success: false, error: expect.any(Error) },
      { success: false, error: expect.any(Error) },
    ]);
    expect(withSmsBudgetLock).toHaveBeenCalled();
  });
});
