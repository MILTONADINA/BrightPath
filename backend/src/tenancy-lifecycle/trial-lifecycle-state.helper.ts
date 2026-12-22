import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { trialStateAt } from './tenant-trial.service';
import type { TrialPolicy, TrialScope } from './trial-lifecycle.port';

export const TRIAL_DAY_MS = 86_400_000;
export interface TrialAccount extends TrialScope {
  trialId: string;
  ownerId: string;
  ownerDigest: string;
  startsAt: Date;
  endsAt: Date;
  trialState: string;
  tenantStatus: string;
  tenantActive: boolean;
  subscriptionStatus: string | null;
  paidStartsAt: Date | null;
  paidEndsAt: Date | null;
  policy: TrialPolicy;
  smsUsed: number;
}
export interface TrialAccess extends TrialScope {
  mode: 'trial' | 'paid' | 'grace' | 'read_only' | 'restricted';
  mayRead: boolean;
  mayExport: boolean;
  mayWrite: boolean;
  daysLeft: number;
  trialEndsAt: string;
  validUntilMs: number;
  policyVersion: string;
  smsRemaining: number;
}
/** One time-bounded decision for the guard and the request snapshot. No cache. */
export function trialAccessAt(
  account: TrialAccount,
  now: Date,
): Readonly<TrialAccess> {
  const at = now.getTime();
  const live =
    account.tenantActive && ['active', 'trial'].includes(account.tenantStatus);
  let mode: TrialAccess['mode'] = live ? 'read_only' : 'restricted';
  let validUntilMs = at;
  const paidStart = account.paidStartsAt?.getTime();
  const paidEnd = account.paidEndsAt?.getTime();
  const paidStatus = account.subscriptionStatus;
  if (live && !['suspended', 'expired'].includes(paidStatus ?? '')) {
    if (
      paidStart !== undefined &&
      paidEnd !== undefined &&
      at >= paidStart &&
      at < paidEnd &&
      ['active', 'past_due', 'cancelled'].includes(paidStatus ?? '')
    ) {
      mode = 'paid';
      validUntilMs = paidEnd;
    } else if (
      trialStateAt(
        { state: account.trialState, ends_at: account.endsAt },
        now,
      ) === 'active' &&
      at >= account.startsAt.getTime()
    ) {
      mode = 'trial';
      validUntilMs = account.endsAt.getTime();
    } else if (
      paidStart !== undefined &&
      paidEnd !== undefined &&
      paidStart < paidEnd &&
      at >= paidEnd &&
      at < paidEnd + account.policy.graceDays * TRIAL_DAY_MS &&
      ['active', 'past_due'].includes(paidStatus ?? '')
    ) {
      mode = 'grace';
      validUntilMs = paidEnd + account.policy.graceDays * TRIAL_DAY_MS;
    }
  }
  return Object.freeze({
    tenantId: account.tenantId,
    schoolId: account.schoolId,
    mode,
    mayRead: live,
    mayExport: live,
    mayWrite: mode === 'trial' || mode === 'paid' || mode === 'grace',
    daysLeft: Math.max(
      0,
      Math.ceil((account.endsAt.getTime() - at) / TRIAL_DAY_MS),
    ),
    trialEndsAt: account.endsAt.toISOString(),
    validUntilMs,
    policyVersion: account.policy.version,
    smsRemaining: Math.max(0, account.policy.smsAllowance - account.smsUsed),
  });
}
export function requireTrialWrite(access: TrialAccess, now: Date): void {
  if (!access.mayWrite || now.getTime() >= access.validUntilMs) {
    throw new HttpException(
      {
        code: ErrorCode.SUBSCRIPTION_INACTIVE,
        message:
          'School is read-only; reads and exports remain available subject to authorization.',
      },
      HttpStatus.PAYMENT_REQUIRED,
    );
  }
}
export function requireTrialPolicy(policy: TrialPolicy): void {
  if (
    !policy.version ||
    !Number.isInteger(policy.offerVersion) ||
    policy.offerVersion < 1 ||
    !Number.isInteger(policy.graceDays) ||
    policy.graceDays < 0 ||
    policy.graceDays > 366 ||
    !Number.isInteger(policy.smsAllowance) ||
    policy.smsAllowance < 0 ||
    ![...policy.trialReminderDays, ...policy.renewalReminderDays].every(
      (day) => Number.isInteger(day) && day >= 0 && day <= 366,
    )
  ) {
    throw new Error('TRIAL_POLICY_UNAVAILABLE');
  }
}
