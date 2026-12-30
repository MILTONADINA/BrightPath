/**
 * features/feature-09 FR-023 (+ FR-015, FR-017): the legacy SMS paths never effect a
 * provider send outside the durable outbox.
 * - SmsService.sendBulkSms (class / grade level / all parents) has no purpose and no
 *   relationship-resolved audience, so it is refused before any recipient lookup.
 * - A route-originated direct send (POST /sms/send, raw numbers) is refused.
 * - The remaining direct path (OTP ceremony, durable system notification) runs under
 *   the tenant's budget row lock, the same FOR UPDATE lock the outbox enqueue takes.
 */
import { ForbiddenException } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { SmsService } from './sms.service';
import type { SmsSenderService } from './sms-sender.service';
import { createSmsDispatchContext } from './sms-dispatch-governance.helper';
import {
  withSmsBudgetLock,
  type SmsEffectState,
} from './sms-budget-lock.helper';
import {
  SMS_BUDGET_NOT_CONFIGURED,
  SMS_BUDGET_UNAVAILABLE,
} from './sms-budget.helper';
import { SmsController } from './sms.controller';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';

function senderStub() {
  return {
    sendSms: jest.fn().mockResolvedValue([{ success: true }]),
  } as unknown as SmsSenderService & { sendSms: jest.Mock };
}

describe('FR-023 legacy bulk SMS is refused outside the outbox', () => {
  it('sendBulkSms refuses with SMS.BULK.OUTBOX_REQUIRED and calls no provider', async () => {
    const sender = senderStub();
    const service = new SmsService(sender);
    const refusal = service.sendBulkSms();
    await expect(refusal).rejects.toBeInstanceOf(DomainException);
    await expect(refusal).rejects.toMatchObject({
      code: ErrorCode.SMS_BULK_OUTBOX_REQUIRED,
    });
    expect(sender.sendSms).not.toHaveBeenCalled();
  });

  it('the send-bulk route refuses even with a well-formed class audience', async () => {
    const sender = senderStub();
    const controller = new SmsController(new SmsService(sender));
    await expect(
      controller.sendBulkSms({
        recipientType: 'class',
        message: 'School closes early today',
        filterIds: ['33333333-3333-4333-8333-333333333333'],
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.SMS_BULK_OUTBOX_REQUIRED });
    expect(sender.sendSms).not.toHaveBeenCalled();
  });

  it('the send route (raw numbers) refuses with SMS.DIRECT_SEND.REFUSED', async () => {
    const sender = senderStub();
    const controller = new SmsController(new SmsService(sender));
    await expect(
      controller.sendSms({
        recipients: [{ phone: '+254700000000' }],
        message: 'hello',
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.SMS_DIRECT_ROUTE_SEND_REFUSED });
    expect(sender.sendSms).not.toHaveBeenCalled();
  });

  it('a route-kind dispatch context cannot reach the sender through sendSms', async () => {
    const sender = senderStub();
    const service = new SmsService(sender);
    const context = createSmsDispatchContext({
      actorId: ACTOR,
      actorKind: 'route',
      audience: 'send',
    });
    await expect(
      service.sendSms(
        [{ phone: '+254700000000' }],
        'hi',
        undefined,
        TENANT,
        context,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SMS_DIRECT_ROUTE_SEND_REFUSED });
    expect(sender.sendSms).not.toHaveBeenCalled();
  });

  it('the OTP ceremony still reaches the sender (it runs under the budget lock there)', async () => {
    const sender = senderStub();
    const service = new SmsService(sender);
    const context = createSmsDispatchContext({
      actorId: ACTOR,
      actorKind: 'otp',
      audience: 'send',
    });
    await service.sendSms(
      [{ phone: '+254700000000' }],
      'Your code is 123456',
      undefined,
      TENANT,
      context,
    );
    expect(sender.sendSms).toHaveBeenCalledTimes(1);
  });
});

describe('FR-023 direct send takes the budget row lock', () => {
  function lockingPrisma(lockRows: unknown[] | Error) {
    const queryRaw = jest.fn();
    if (lockRows instanceof Error) queryRaw.mockRejectedValue(lockRows);
    else queryRaw.mockResolvedValue(lockRows);
    const tx = { $queryRaw: queryRaw };
    const prisma = {
      $transaction: jest.fn((fn: (client: typeof tx) => Promise<unknown>) =>
        fn(tx),
      ),
    };
    return { prisma, tx, queryRaw };
  }

  const policy = {
    version: 3,
    max_bytes_per_message: 640,
    max_segments_per_message: 4,
    period_segment_allowance: 1000,
    period_start: new Date('2026-11-01T00:00:00Z'),
    period_end: new Date('2026-12-01T00:00:00Z'),
  };

  it('locks the covering budget row FOR UPDATE before running the dispatch', async () => {
    const { prisma, tx, queryRaw } = lockingPrisma([policy]);
    const state: SmsEffectState = { effected: false };
    const run = jest.fn().mockResolvedValue(['sent']);
    await expect(
      withSmsBudgetLock(prisma as never, TENANT, state, () => ['refused'], run),
    ).resolves.toEqual(['sent']);
    const sql = JSON.stringify(queryRaw.mock.calls[0][0]);
    expect(sql).toContain('FOR UPDATE');
    expect(sql).toContain('communication_sms_budget_policies');
    expect(run).toHaveBeenCalledWith(tx);
    expect(queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      run.mock.invocationCallOrder[0],
    );
  });

  it('refuses SMS_BUDGET_NOT_CONFIGURED and dispatches nothing when no budget covers now', async () => {
    const { prisma } = lockingPrisma([]);
    const run = jest.fn();
    await expect(
      withSmsBudgetLock(
        prisma as never,
        TENANT,
        { effected: false },
        (code) => code,
        run,
      ),
    ).resolves.toBe(SMS_BUDGET_NOT_CONFIGURED);
    expect(run).not.toHaveBeenCalled();
  });

  it('a lock failure before any effect refuses SMS_BUDGET_UNAVAILABLE (fail closed)', async () => {
    const { prisma } = lockingPrisma(new Error('lock timeout'));
    const run = jest.fn();
    await expect(
      withSmsBudgetLock(
        prisma as never,
        TENANT,
        { effected: false },
        (code) => code,
        run,
      ),
    ).resolves.toBe(SMS_BUDGET_UNAVAILABLE);
    expect(run).not.toHaveBeenCalled();
  });

  it('a failure after a provider effect is rethrown, never reported as nothing sent', async () => {
    const { prisma } = lockingPrisma([policy]);
    const state: SmsEffectState = { effected: false };
    const boom = new Error('commit failed');
    await expect(
      withSmsBudgetLock(
        prisma as never,
        TENANT,
        state,
        (code) => code,
        () => {
          state.effected = true;
          return Promise.reject(boom);
        },
      ),
    ).rejects.toBe(boom);
  });

  it('a dispatch error before any effect refuses SMS_BUDGET_UNAVAILABLE, never success', async () => {
    const { prisma } = lockingPrisma([policy]);
    await expect(
      withSmsBudgetLock(
        prisma as never,
        TENANT,
        { effected: false },
        (code) => code,
        () => Promise.reject(new ForbiddenException('x')),
      ),
    ).resolves.toBe(SMS_BUDGET_UNAVAILABLE);
  });
});
