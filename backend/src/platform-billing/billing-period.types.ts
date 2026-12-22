/** Practice-only orchestration; no public route or release admission. */
export interface SchoolBillingScope {
  tenantId: string;
  schoolId: string;
  subscriptionId: string;
  country: string;
  firstStartsAt: string;
  planVersion: string;
  /** Set when the first paid period follows a trial; equals firstStartsAt. */
  trialEndsAt?: string;
}
export interface PriceSnapshot {
  version: string;
  regionVersion: string;
  region: string;
  country: string;
  cadence: 'term' | 'month';
  currency: string;
  rateMinor: string;
  minimumMinor: string;
  effectiveAt: string;
  tax: { status: 'undetermined'; rate: null };
}
export interface CountSnapshot {
  count: number;
  cutoff: string;
  sourceVersion: string;
  evidenceRef: string;
  /** Present only when the count was taken before the period started. */
  countedAt?: string;
}
export interface PeriodSnapshot {
  scope: SchoolBillingScope;
  price: PriceSnapshot;
  learners: CountSnapshot;
  startsAt: string;
  endsAt: string;
  calendarVersion: string | null;
  amountMinor: string;
  invoiceNumber: string;
  practiceOnly: boolean;
  termNo: number;
}
export interface BillingPeriod {
  id: string;
  snapshot: PeriodSnapshot;
}
export interface RenewalLink {
  termId: string;
  intentId: string;
  effectId: string;
}
export interface VerifiedPayment {
  tenantId: string;
  schoolId: string;
  subscriptionId: string;
  periodId: string;
  effectId: string;
  amountMinor: string;
  currency: string;
  evidenceRef: string;
  providerRef: string;
}
export interface StandingProjection {
  tenantId: string;
  schoolId: string;
  revision: number;
  standing: 'full' | 'read_only';
  exportAllowed: true;
  validUntil: string;
  source: 'platform_billing';
}
export class BillingRefusal extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}
export function refuse(code: string): never {
  throw new BillingRefusal(code);
}
