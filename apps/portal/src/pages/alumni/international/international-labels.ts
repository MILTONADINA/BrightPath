/**
 * Copy for feature-49 journey evidence and international money screens.
 * Keyed English copy (V1). Reason codes come from the server
 * (alumni-journey-claims.helper.ts, alumni-wire-prerequisite.helper.ts); an
 * unknown code is shown verbatim rather than guessed.
 */
import type { AlumniReleaseClaim } from '@/lib/api/alumni-international';

/**
 * Claim labels. MOBILE_READY is labelled as a readiness claim under review,
 * never as a positive statement: a responsive portal is not evidence (FR-007).
 */
export const CLAIM_LABEL: Record<AlumniReleaseClaim, string> = {
  MOBILE_READY: 'Mobile readiness claim',
  NATIVE: 'Native app journey',
  PWA: 'PWA journey',
  MPESA_DONATION: 'M-Pesa donation',
  SMS_REMINDER: 'SMS reminder',
  WHATSAPP_LINK: 'WhatsApp or community link',
};

/** The provider/surface evidence columns the reviewer page reports. */
export const EVIDENCE_CLAIMS: readonly AlumniReleaseClaim[] = [
  'MPESA_DONATION',
  'SMS_REMINDER',
  'WHATSAPP_LINK',
  'NATIVE',
  'PWA',
];

const CLAIM_REASON: Record<string, string> = {
  APPEARANCE_IS_NOT_EVIDENCE: 'A responsive page, sample screens or a prototype is not evidence',
  O_49_3_NO_NATIVE_OR_PWA_JOURNEY: 'No alumni journey is admitted for native or PWA (decision O-49-3)',
  OWNER_PROVIDER_001_NO_PROVIDER: 'No payment, SMS, WhatsApp or push provider is approved (OWNER-PROVIDER-001)',
  NO_ADMITTED_JOURNEY: 'No journey is admitted in the approved release profile',
  CONSENT_EVIDENCE_MISSING: 'Consent evidence missing',
  PRIVACY_EVIDENCE_MISSING: 'Privacy evidence missing',
  RECOVERY_EVIDENCE_MISSING: 'Recovery evidence missing',
  PROVIDER_EVIDENCE_MISSING: 'Provider evidence missing',
  MERCHANT_EVIDENCE_MISSING: 'Merchant evidence missing',
};

/** `CODE:journey` reasons keep the journey name after the label. */
export function claimReasonLabel(reason: string): string {
  const [code, journey] = reason.split(':', 2);
  const label = CLAIM_REASON[code];
  if (!label) return reason;
  return journey ? `${label} (${journey})` : label;
}

export const MODE_LABEL: Record<string, string> = {
  CONNECTED_ONLY: 'Connected only',
  SIGNED_CACHE: 'Signed cached projection (bounded)',
};

export function modeLabel(mode: string): string {
  return MODE_LABEL[mode] ?? mode;
}

/**
 * FR-008: the inputs wire settlement needs before it could ever be enabled.
 * Settlement is independently disabled by the release profile, so every item
 * is listed as missing until a server read proves otherwise; there is no
 * prerequisite read endpoint today (open question recorded in notes).
 */
export const WIRE_PREREQUISITES: ReadonlyArray<{ code: string; label: string }> = [
  { code: 'WIRE_SETTLEMENT_DISABLED', label: 'Owner approval to enable wire settlement in the release profile' },
  { code: 'MISSING_ACCOUNT_OWNERSHIP_REF', label: 'Approved destination account ownership' },
  { code: 'UNKNOWN_COUNTRY', label: 'Approved destination country' },
  { code: 'UNKNOWN_CURRENCY', label: 'Approved single currency for the country' },
  { code: 'MISSING_COMPLIANCE_REF', label: 'Sanctions, AML or other applicable compliance evidence' },
  { code: 'MISSING_FEES_FX_REF', label: 'Approved fees and FX terms' },
  { code: 'MISSING_CALLBACK_RECONCILIATION_REF', label: 'Authentic provider callback and reconciliation' },
  { code: 'MISSING_REFUND_RECOVERY_REF', label: 'Refund and recovery procedure' },
];

const WIRE_REASON: Record<string, string> = {
  WIRE_SETTLEMENT_DISABLED: 'Wire settlement is disabled',
  UNKNOWN_COUNTRY: 'Country is unknown or not approved',
  UNKNOWN_CURRENCY: 'Currency is unknown or not approved for the country',
  UNKNOWN_ACCOUNT: 'Account is unknown or not the approved account',
  STALE_PREREQUISITE: 'An approved input is stale or expired',
  CHAPTER_OR_LOCATION_CONSENT_IS_NOT_WIRE_AUTHORITY:
    'Chapter or abroad-location consent gives no authority for a wire',
  MISSING_ACCOUNT_OWNERSHIP_REF: 'Account ownership evidence missing',
  MISSING_COMPLIANCE_REF: 'Compliance evidence missing',
  MISSING_FEES_FX_REF: 'Fees and FX evidence missing',
  MISSING_CALLBACK_RECONCILIATION_REF: 'Callback and reconciliation evidence missing',
  MISSING_REFUND_RECOVERY_REF: 'Refund and recovery evidence missing',
};

export function wireReasonLabel(reason: string): string {
  return WIRE_REASON[reason] ?? reason;
}

export const WIRE_STATE_LABEL: Record<string, string> = {
  DENIED: 'Denied (no effect)',
  INDETERMINATE: 'Indeterminate: reconciliation open',
  SETTLED: 'Settled',
  FAILED: 'Failed',
};

/** Exact minor-unit integer string shown with its own currency code only. */
export function wireAmountLabel(amountMinor: string, currency: string): string {
  const code = /^[A-Z]{3}$/.test(currency) ? currency : null;
  const exact = /^[0-9]{1,18}$/.test(amountMinor) ? amountMinor : null;
  if (!exact) return 'Amount unavailable';
  if (!code) return `${exact} minor units (currency unavailable)`;
  return `${exact} minor units of ${code}`;
}

export const OFFLINE_COPY =
  'You are offline. Nothing is saved on this device and nothing is queued; reconnect to load current records.';
