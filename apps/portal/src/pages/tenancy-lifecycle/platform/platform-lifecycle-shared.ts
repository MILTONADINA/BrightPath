/**
 * Shared helpers for the feature 36 operator (platform admin) lifecycle
 * screens: offers, activation, trial, suspension, cancellation, deletion plan
 * and the tenant lifecycle timeline. Nothing here decides authority; every
 * effect is the backend's answer, rendered.
 */
import { useEffect, useState } from 'react';
import { backendApi } from '@/lib/backend-api';
import { DENIED_COPY, isDenied, httpStatus, isOnline, refusalCode, refusalMessage, saveFailureMessage } from '../lifecycle-screen-shared';

/** Feature 36 Screen Requirements: empty state for offers. */
export const NO_OFFER_COPY = 'No approved offer is available for this tenant.';

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Typed refusals with a next step (clients discriminate by code, never status). */
export const ROSTER_NOTICE = 'No verified operator roster is installed. Ask the deployment owner to install or renew it.';
const PLATFORM_REFUSAL_COPY: Record<string, string> = {
  OPERATOR_ROSTER_UNVERIFIED: ROSTER_NOTICE,
  'SAAS.OFFER.UNAVAILABLE':
    'This offer cannot become terms for this tenant (not approved, expired, superseded, or addressed to another tenant). Choose a current approved offer, or ask a catalogue manager for one.',
  'SAAS.ACTIVATION.EVIDENCE_REQUIRED':
    'This offer is charged, so a conclusive collection evidence reference is required. Enter the reference of the confirmed payment and try again.',
  'SAAS.TERMS.ALREADY_ACTIVE':
    'This tenant already has active or pending terms. Review the lifecycle timeline before changing them.',
  'SAAS.TRIAL.NOT_ELIGIBLE':
    'This tenant is not eligible for a trial under this offer (for example, a trial was already used). Nothing was started.',
  'SAAS.OFFER.APPROVAL_CONFLICT':
    'This offer cannot be approved by you: the approver must be a different operator from the author, and only a draft can be approved.',
  'ENTITLEMENT.SUSPENSION.CONFLICT':
    'The suspension changed since you opened it. Reload the timeline to see the recorded state.',
  'ENTITLEMENT.OPERATION_MAP.UNAVAILABLE':
    'No approved operation map version covers these entitlement keys. Check the map version and keys; nothing was suspended.',
  'TENANT.CANCELLATION.POLICY_UNAVAILABLE':
    'That cancellation policy version is not approved. Check the version with counsel; nothing was cancelled.',
  'TENANT.CANCELLATION.CONFLICT':
    'A cancellation was already recorded differently. Reload the timeline to see it.',
  'TENANT.CANCELLATION.STATUS_REFUSED':
    'This subscription cannot be cancelled from its current status. Nothing was changed.',
  'TENANT.DELETION.PLAN_NOT_FOUND': 'This deletion plan was not found for this tenant.',
  'TENANT.DELETION.POLICY_REQUIRED':
    'No approved retention policy covers this tenant, so the plan keeps everything. Ask counsel for the policy row.',
  'RELEASE.OPERATION.DISABLED': 'This operation is not enabled in the current release.',
  'TENANT.NOT_FOUND': 'This tenant was not found.',
};

export function platformRefusalMessage(error: unknown): string {
  const code = refusalCode(error);
  if (code !== null && code in PLATFORM_REFUSAL_COPY) return PLATFORM_REFUSAL_COPY[code];
  if (code === null && httpStatus(error) === 404) return 'This item was not found.';
  return refusalMessage(error);
}

/** A local precondition error (not a server answer) keeps its own message. */
export class LocalPreconditionError extends Error {}

export function mutationErrorMessage(error: unknown): string {
  if (error instanceof LocalPreconditionError) return error.message;
  return saveFailureMessage(error, platformRefusalMessage);
}

export { DENIED_COPY };

export function offerReadFailure(error: unknown): string {
  if (refusalCode(error) === 'OPERATOR_ROSTER_UNVERIFIED') return ROSTER_NOTICE;
  return isDenied(error) ? DENIED_COPY : platformRefusalMessage(error);
}

/** Tracks navigator.onLine; lifecycle operations are never queued offline. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(isOnline);
  useEffect(() => {
    const update = () => setOnline(isOnline());
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

/**
 * Effectful POST: body `intent_id` plus the same value as the
 * `Idempotency-Key` header (features/README item 2). A retry after a failure
 * reuses the same intent so the server returns the one recorded effect.
 */
export async function postIntent<T>(path: string, body: Record<string, unknown>, intentId: string): Promise<T> {
  const response = await backendApi.post<T>(
    path,
    { ...body, intent_id: intentId },
    { headers: { 'Idempotency-Key': intentId } },
  );
  return response.data;
}

export function nowLocalInput(): string {
  const d = new Date();
  d.setSeconds(0, 0);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export function formatInstant(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
}

/** Operator view of one versioned offer, as the backend returns the row. */
export interface CommercialOffer {
  id: string;
  offer_key: string;
  version: number;
  plan_code: string;
  eligible_tenant_id: string;
  cohort: string | null;
  country_code: string;
  currency: string;
  price_amount: string | null;
  billing_period: string;
  tax_code: string;
  tax_rate: string;
  entitlements: unknown;
  trial_days: number | null;
  trial_conversion: string | null;
  terms_ref: string;
  valid_from: string;
  valid_to: string;
  /** BP-SAAS-ACTIVATE-001: entitlement end activation copies to the tenant subscription; null is not activatable. */
  entitlement_ends_at?: string | null;
  state: string;
  authored_by: string;
  approved_by: string | null;
  approved_at: string | null;
}

export interface OfferPage {
  items: CommercialOffer[];
  next_cursor: string | null;
}

export type OfferStatus = 'draft' | 'approved' | 'not_yet_valid' | 'expired' | 'other';

/** Display status only; the server re-checks every term on use. */
export function offerStatus(offer: CommercialOffer, now = new Date()): OfferStatus {
  if (offer.state === 'draft') return 'draft';
  if (offer.state !== 'approved') return 'other';
  if (new Date(offer.valid_from).getTime() > now.getTime()) return 'not_yet_valid';
  if (new Date(offer.valid_to).getTime() <= now.getTime()) return 'expired';
  return 'approved';
}

/** Text label (state is never conveyed by colour alone). */
export const OFFER_STATUS_LABEL: Record<OfferStatus, string> = {
  draft: 'Draft — awaiting a second operator’s approval',
  approved: 'Approved and current',
  not_yet_valid: 'Approved — not yet valid',
  expired: 'Expired',
  other: 'Not available',
};

/** Offers an operator may present for this tenant: approved, current, addressed to it. */
export function presentableOffers(offers: CommercialOffer[], tenantId: string, now = new Date()): CommercialOffer[] {
  return offers.filter(
    (o) =>
      o.eligible_tenant_id === tenantId &&
      o.cohort === null &&
      o.price_amount !== null &&
      offerStatus(o, now) === 'approved',
  );
}

export function offerLabel(offer: CommercialOffer): string {
  const price = offer.price_amount === null ? 'unpriced' : `${offer.currency} ${offer.price_amount}`;
  return `${offer.offer_key} v${offer.version} — ${offer.plan_code}, ${price} per ${offer.billing_period}`;
}

/**
 * The terms digest the backend binds a presentation to. It mirrors
 * `offerTermsDigest` in backend/src/tenancy-lifecycle/commercial-offer-terms.helper.ts
 * over the row exactly as the operator saw it. A mismatch is refused by the
 * server as SAAS.OFFER.UNAVAILABLE (fail closed); it can never activate
 * different terms. Open question: the operator list should return this digest.
 */
export async function offerTermsDigest(offer: CommercialOffer): Promise<string> {
  const terms = [
    offer.id,
    offer.offer_key,
    offer.version,
    offer.plan_code,
    offer.eligible_tenant_id,
    offer.cohort,
    offer.country_code,
    offer.currency,
    offer.price_amount,
    offer.billing_period,
    offer.tax_code,
    offer.tax_rate,
    offer.entitlements,
    offer.trial_days,
    offer.trial_conversion,
    offer.terms_ref,
    new Date(offer.valid_from).toISOString(),
    new Date(offer.valid_to).toISOString(),
    offer.entitlement_ends_at ? new Date(offer.entitlement_ends_at).toISOString() : null,
  ];
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new LocalPreconditionError('A secure browser context is required to confirm offer terms. Nothing was saved.');
  }
  const bytes = new TextEncoder().encode(JSON.stringify(terms));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Bounded read of the operator offer catalogue (at most 5 pages of 100). */
export const OFFER_SCAN_PAGE_LIMIT = 5;

export async function fetchOfferCatalogue(): Promise<{ offers: CommercialOffer[]; truncated: boolean }> {
  const offers: CommercialOffer[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < OFFER_SCAN_PAGE_LIMIT; page += 1) {
    const params: Record<string, string | number> = { limit: 100 };
    if (cursor) params.cursor = cursor;
    const response = await backendApi.get<OfferPage>('/platform/commercial-offers', { params });
    offers.push(...response.data.items);
    cursor = response.data.next_cursor;
    if (!cursor) return { offers, truncated: false };
  }
  return { offers, truncated: true };
}

/** At most this many activation choices per read (the backend's bound). */
export const ACTIVATION_OFFER_LIMIT = 100;

/**
 * BP-SAAS-ACTIVATE-001 supporting read (INV-AUTHZ-046): the approved, current
 * offers this one tenant may activate, admitted by the activation duty itself
 * rather than the catalogue capability. The server applies the activation rule;
 * `truncated` says more versions exist than one read returns.
 */
export async function fetchActivationOffers(tenantId: string): Promise<{ offers: CommercialOffer[]; truncated: boolean }> {
  const response = await backendApi.get<{ items: CommercialOffer[]; truncated: boolean }>(
    `/platform/tenants/${tenantId}/activation-offers`,
    { params: { limit: ACTIVATION_OFFER_LIMIT } },
  );
  return { offers: response.data.items, truncated: response.data.truncated === true };
}

/** The approved offers a trial may start from (admitted by saas.trial.start). */
export async function fetchTrialOffers(tenantId: string): Promise<{ offers: CommercialOffer[]; truncated: boolean }> {
  const response = await backendApi.get<{ items: CommercialOffer[]; truncated: boolean }>(
    `/platform/tenants/${tenantId}/trial-offers`,
    { params: { limit: ACTIVATION_OFFER_LIMIT } },
  );
  return { offers: response.data.items, truncated: response.data.truncated === true };
}

export const suspensionsKey = (tenantId: string) => ['platform', 'operator-suspensions', tenantId];
