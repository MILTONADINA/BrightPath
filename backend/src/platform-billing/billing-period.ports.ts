import type { BillingSql } from './billing-database';
import type {
  BillingPeriod,
  CountSnapshot,
  PriceSnapshot,
  RenewalLink,
  SchoolBillingScope,
  StandingProjection,
  VerifiedPayment,
} from './billing-period.types';
import { refuse } from './billing-period.types';

export interface BillingScopePort {
  /** Derives country, subscription and first start from persisted school/trial facts. */
  resolve(tenantId: string, schoolId: string): Promise<SchoolBillingScope>;
}
export interface ActiveStudentCountPort {
  /** Distinct active learners at cutoff, excluding future/deleted/withdrawn rows. */
  /** `sql` is the transaction that opens or quotes the period. */
  count(
    scope: SchoolBillingScope,
    cutoff: string,
    sql: BillingSql,
  ): Promise<CountSnapshot>;
}
export interface BillingPricePort {
  /** Immutable price AND country-region mapping in force at this period's start. */
  at(country: string, startsAt: string): Promise<PriceSnapshot>;
}
export interface InvoiceNumberPort {
  /** Durable reservation by period id; retries MUST return the same number. */
  reserve(periodId: string): Promise<{ number: string; practiceOnly: boolean }>;
}
export class PracticeInvoiceNumbers implements InvoiceNumberPort {
  reserve(periodId: string) {
    return Promise.resolve({
      number: `PRACTICE-ONLY-${periodId}`,
      practiceOnly: true,
    });
  }
}
export interface BillingLifecyclePort {
  /** Delegates to SaasRenewalService; never charges or activates on an invoice. */
  renew(period: BillingPeriod): Promise<RenewalLink>;
  /** Delegates only verified, exact payment to SaasCollectionService. Answers
   * with the provider reference the settled canonical intent holds afterwards,
   * or null when it holds none. Refuses when the intent is not settled.
   */
  reconcile(
    period: BillingPeriod,
    link: RenewalLink,
    payment: VerifiedPayment,
  ): Promise<string | null>;
}
export interface BillingPaymentPort {
  /** Resolves server-verified provider evidence; redirects/invoice state are insufficient.
   * `providerRef` is unique per provider charge, and `periodId` is the one period
   * that charge was made for.
   */
  verify(evidenceRef: string): Promise<VerifiedPayment | null>;
}
export interface BillingStandingPort {
  /** Apply iff revision is newer; equal retries converge, older deliveries cannot win.
   * Atomically invalidate guard/request-snapshot caches; never extend past validUntil.
   * Read-only retains authorised reads/export/payment/recovery, never business writes.
   */
  apply(projection: StandingProjection): Promise<void>;
}
export class UnconfiguredBillingDependencies
  implements
    BillingScopePort,
    ActiveStudentCountPort,
    BillingPricePort,
    BillingPaymentPort,
    BillingStandingPort
{
  resolve(): Promise<SchoolBillingScope> {
    return Promise.reject(new Error('BILLING_SCOPE_UNCONFIGURED'));
  }
  count(): Promise<CountSnapshot> {
    return Promise.reject(new Error('BILLING_ENROLMENT_UNCONFIGURED'));
  }
  at(): Promise<PriceSnapshot> {
    return Promise.reject(new Error('BILLING_PRICES_UNCONFIGURED'));
  }
  verify(): Promise<VerifiedPayment | null> {
    return Promise.resolve(null);
  }
  apply(): Promise<void> {
    return Promise.reject(new Error('BILLING_STANDING_UNCONFIGURED'));
  }
}
export function assertPracticeRuntime(runtime: string): void {
  if (runtime !== 'practice') refuse('BILLING_PRACTICE_ONLY');
}
