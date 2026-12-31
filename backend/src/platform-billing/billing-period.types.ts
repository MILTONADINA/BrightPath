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
/** Set when a trial ends inside a term: the rest of that term, by days. */
export interface Proration {
  termStartsAt: string;
  billedDays: number;
  termDays: number;
  termAmountMinor: string;
}
/** What a term costs, before it is numbered as a period. */
export interface TermFigures {
  scope: SchoolBillingScope;
  price: PriceSnapshot;
  learners: CountSnapshot;
  startsAt: string;
  endsAt: string;
  calendarVersion: string | null;
  amountMinor: string;
  proration?: Proration;
}
export interface PeriodSnapshot extends TermFigures {
  invoiceNumber: string;
  practiceOnly: boolean;
  termNo: number;
}
/** An early payment as prepared. It confers nothing until it is paid. */
export interface BillingQuote {
  /** The period id the quoted figures take if paid while no period is open. */
  id: string;
  effectId: string;
  snapshot: TermFigures;
}
/** A quote, or the period already open at the trial end (which has no quote effect). */
export interface TrialOffer {
  id: string;
  effectId?: string;
  snapshot: TermFigures;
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
  /** A charge is identified by these three together, across all tenants. */
  provider: string;
  merchantAccountId: string;
  providerRef: string;
}
export type ChargeIdentity = Pick<
  VerifiedPayment,
  'provider' | 'merchantAccountId' | 'providerRef'
>;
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
