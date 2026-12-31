import { Prisma } from '@prisma/client';
import type { TrialAccount } from './trial-lifecycle-state.helper';
import type {
  TrialPolicy,
  TrialDatabasePort,
  TrialSql,
  VerifiedSchoolPayment,
} from './trial-lifecycle.port';
export const scope = {
  tenantId: '11111111-1111-4111-8111-111111111111',
  schoolId: '22222222-2222-4222-8222-222222222222',
};
export const now = new Date('2026-12-22T12:00:00Z');
export const day = 86_400_000;
export const policy: TrialPolicy = {
  version: 'price-v1',
  offerId: '33333333-3333-4333-8333-333333333333',
  offerVersion: 1,
  graceDays: 14,
  smsAllowance: 20,
  trialReminderDays: [7, 3, 1],
  renewalReminderDays: [0, 7, 13],
};
export function account(over: Partial<TrialAccount> = {}): TrialAccount {
  return {
    ...scope,
    trialId: '44444444-4444-4444-8444-444444444444',
    ownerId: '55555555-5555-4555-8555-555555555555',
    ownerDigest: 'owner-1',
    startsAt: now,
    endsAt: new Date(now.getTime() + 30 * day),
    trialState: 'active',
    tenantStatus: 'active',
    tenantActive: true,
    subscriptionStatus: null,
    paidStartsAt: null,
    paidEndsAt: null,
    policy,
    smsUsed: 0,
    ...over,
  };
}
export function payment(
  over: Partial<VerifiedSchoolPayment> = {},
): VerifiedSchoolPayment {
  return {
    ...scope,
    paymentId: 'payment-1',
    effectId: '66666666-6666-4666-8666-666666666666',
    quoteId: '77777777-7777-4777-8777-777777777777',
    paymentRef: 'payment-1',
    provider: 'simulator',
    merchantRef: 'merchant-1',
    offerId: policy.offerId,
    offerVersion: policy.offerVersion,
    amount: '7500.00',
    currency: 'KES',
    periodDurationMs: 90 * day,
    ...over,
  };
}
export function queuedSql(responses: object[][] = []) {
  const calls: Prisma.Sql[] = [];
  const db: TrialDatabasePort = {
    query<T extends object>(sql: Prisma.Sql): Promise<T[]> {
      calls.push(sql);
      return Promise.resolve((responses.shift() ?? []) as T[]);
    },
    transaction<T>(work: (sql: TrialSql) => Promise<T>): Promise<T> {
      return work(db);
    },
  };
  return { db, calls };
}
