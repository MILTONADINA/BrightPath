import { ForbiddenException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { lockActiveSmsBudget } from '../outbox/comm-outbox-reserve.helper';
import {
  SMS_BUDGET_NOT_CONFIGURED,
  SMS_BUDGET_UNAVAILABLE,
  type SmsBudgetClient,
  type SmsBudgetRefusal,
} from './sms-budget.helper';

/** Longest a direct (OTP / system notification) send may hold the budget row. */
export const SMS_DIRECT_LOCK_MAX_WAIT_MS = 10_000;
export const SMS_DIRECT_LOCK_TIMEOUT_MS = 120_000;

/** Set by the dispatcher the moment it hands a message to the provider or simulator. */
export interface SmsEffectState {
  effected: boolean;
}

/** One direct dispatch: `budgetClient` is the lock transaction when a tenant is named. */
export interface DirectSmsDispatch<R, C> {
  recipients: R[];
  message: string;
  senderId?: string;
  tenantId?: string;
  dispatchContext?: C;
  /** Feature 75 FR-015: the school scope for exact-channel provider admission. */
  organizationId?: string | null;
  state: SmsEffectState;
  budgetClient: SmsBudgetClient;
}

const logger = new Logger('SmsBudgetLock');

/**
 * features/feature-09 FR-023 + FR-017 (round 7 OPEN: "the direct sendSms path takes
 * no budget row lock"). A direct send (OTP ceremony, durable system notification)
 * now runs under the SAME `FOR UPDATE` lock on the tenant's covering
 * communication_sms_budget_policies row that the outbox enqueue takes. The budget is
 * checked under the lock and the lock is held across the provider calls, so the
 * acceptances this send records (committed on their own connection) are visible to
 * the next locker before it checks. A direct send racing an enqueue or another
 * direct send is therefore serialised and the period allowance cannot be exceeded.
 *
 * No covering budget refuses SMS_BUDGET_NOT_CONFIGURED; a lock or transaction
 * failure before any effect refuses SMS_BUDGET_UNAVAILABLE (fail closed). A failure
 * after an effect is rethrown, never reported as "nothing sent".
 */
export async function withSmsBudgetLock<T>(
  prisma: Pick<PrismaService, '$transaction'>,
  tenantId: string,
  state: SmsEffectState,
  refuse: (code: SmsBudgetRefusal) => T,
  run: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  try {
    return await prisma.$transaction(
      async (tx) => {
        try {
          await lockActiveSmsBudget(tx, tenantId, new Date());
        } catch (err) {
          if (err instanceof ForbiddenException) {
            return refuse(SMS_BUDGET_NOT_CONFIGURED);
          }
          throw err;
        }
        return run(tx);
      },
      {
        maxWait: SMS_DIRECT_LOCK_MAX_WAIT_MS,
        timeout: SMS_DIRECT_LOCK_TIMEOUT_MS,
      },
    );
  } catch (err) {
    if (state.effected) throw err;
    logger.error('SMS budget lock unavailable; direct send refused');
    return refuse(SMS_BUDGET_UNAVAILABLE);
  }
}
