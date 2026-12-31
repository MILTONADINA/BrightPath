import type { Prisma } from '@prisma/client';

export interface TrialScope {
  tenantId: string;
  schoolId: string;
}
export interface TrialPolicy {
  version: string;
  offerId: string;
  offerVersion: number;
  graceDays: number;
  smsAllowance: number;
  trialReminderDays: number[];
  renewalReminderDays: number[];
}
/** Both adapters are server-owned. Never bind either to request-body data. */
export interface TrialOpeningPort {
  verifiedOwner(scope: TrialScope): Promise<{
    subjectId: string;
    emailIdentity: string;
    /** A recorded operator decision allowing this owner one more trial. */
    secondTrialDecisionId?: string;
  } | null>;
  policy(scope: TrialScope): Promise<TrialPolicy | null>;
}
export interface VerifiedSchoolPayment {
  tenantId: string;
  schoolId: string;
  /** The school's own payment id that was asked about. */
  paymentId: string;
  effectId: string;
  quoteId: string;
  /** The provider's own transaction reference (INV-MONEY-072). */
  paymentRef: string;
  provider: string;
  merchantRef: string;
  offerId: string;
  offerVersion: number;
  amount: string;
  currency: string;
  /** Period length resolved by billing from the accepted calendar/price version. */
  periodDurationMs: number;
}
/** Payments builder must reconcile provider + immutable quote, merchant, amount,
 * currency, school and collection effect BEFORE returning this result. A redirect
 * or an unverified webhook is never an implementation of this port. */
export interface ServerVerifiedSchoolPaymentPort {
  verify(
    scope: TrialScope,
    paymentId: string,
  ): Promise<VerifiedSchoolPayment | null>;
}
export interface TrialSql {
  query<T extends object>(sql: Prisma.Sql): Promise<T[]>;
}
export interface TrialDatabasePort extends TrialSql {
  transaction<T>(work: (sql: TrialSql) => Promise<T>): Promise<T>;
}
export interface TrialRuntimePort {
  assertPractice(): void;
}
export interface TrialClock {
  now(): Date;
}
export class UnconfiguredSchoolPayment implements ServerVerifiedSchoolPaymentPort {
  verify(): Promise<null> {
    return Promise.resolve(null);
  }
}
