import { backendApi } from '@/lib/backend-api';
import { decodeLibraryRecord, intentHeaders, textOrNull } from './library-request';

/**
 * FR-006 Fines and appeals view (FR-009, FR-014, FR-015). Bodies follow
 * AssessFineDto, FileFineAppealDto and DecideFineAppealDto. The assessed fine
 * carries its exact-money obligation (LibraryFineObligationDto): integer minor
 * units as a string, one ISO 4217 currency and the policy version it is bound
 * to. Money is formatted from minor units with the obligation's own currency and
 * is never added across fines or currencies.
 *
 * OPEN QUESTIONS (FR-006): there is no GET route for obligations or appeals;
 * the assess response does not include the remaining headroom or the appeal
 * deadline date, so the view says so instead of computing them.
 */
export interface LibraryFineObligation {
  amount_minor: string;
  currency: string;
  policy_version_id: string;
}

export interface LibraryAssessedFine {
  id: string;
  status: string | null;
  obligation: LibraryFineObligation | null;
}

export interface LibraryFineAppeal {
  id: string;
  fine_id: string;
  status: string;
  timely: boolean | null;
  filed_on: string | null;
  decided_on: string | null;
  decision_reason: string | null;
}

function toObligation(value: unknown): LibraryFineObligation | null {
  if (typeof value !== 'object' || value === null) return null;
  const r = value as Record<string, unknown>;
  if (typeof r.amount_minor !== 'string' || typeof r.currency !== 'string') return null;
  return { amount_minor: r.amount_minor, currency: r.currency, policy_version_id: String(r.policy_version_id ?? '') };
}

export function toAssessedFine(r: Record<string, unknown>): LibraryAssessedFine {
  return { id: String(r.id ?? ''), status: textOrNull(r.status), obligation: toObligation(r.obligation) };
}

export function toFineAppeal(r: Record<string, unknown>): LibraryFineAppeal {
  return {
    id: String(r.id ?? ''),
    fine_id: String(r.fine_id ?? ''),
    status: String(r.status ?? ''),
    timely: typeof r.timely === 'boolean' ? r.timely : null,
    filed_on: textOrNull(r.filed_on),
    decided_on: textOrNull(r.decided_on),
    decision_reason: textOrNull(r.decision_reason),
  };
}

export interface AssessFineInput {
  source: 'loan' | 'loss';
  source_id: string;
  /** Decimal string with at most two places, e.g. "50.00". */
  amount: string;
  currency: string;
}

/** POST /library/fines. Exactly one of loan_id or loss_id is sent. */
export async function assessLibraryFine(input: AssessFineInput, intentId: string): Promise<LibraryAssessedFine> {
  const body = {
    [input.source === 'loan' ? 'loan_id' : 'loss_id']: input.source_id,
    amount: input.amount,
    currency: input.currency,
    intent_id: intentId,
  };
  const { data } = await backendApi.post('/library/fines', body, intentHeaders(intentId));
  return toAssessedFine(decodeLibraryRecord(data));
}

/** POST /library/fines/:id/appeals. */
export async function fileLibraryFineAppeal(fineId: string, reason: string, intentId: string): Promise<LibraryFineAppeal> {
  const { data } = await backendApi.post(
    `/library/fines/${encodeURIComponent(fineId)}/appeals`,
    { reason, intent_id: intentId },
    intentHeaders(intentId),
  );
  return toFineAppeal(decodeLibraryRecord(data));
}

/** POST /library/fine-appeals/:id/decision by a reviewer who did not assess or appeal. */
export async function decideLibraryFineAppeal(
  appealId: string,
  outcome: 'upheld' | 'reversed',
  reason: string,
  intentId: string,
): Promise<LibraryFineAppeal> {
  const { data } = await backendApi.post(
    `/library/fine-appeals/${encodeURIComponent(appealId)}/decision`,
    { outcome, reason, intent_id: intentId },
    intentHeaders(intentId),
  );
  return toFineAppeal(decodeLibraryRecord(data));
}

/** AssessFineDto POSITIVE_MONEY: strictly positive, up to 8 whole digits, 2 places. */
export const FINE_AMOUNT_PATTERN = /^(?!0+(\.0{1,2})?$)\d{1,8}(\.\d{1,2})?$/;
export const CURRENCY_PATTERN = /^[A-Z]{3}$/;

/**
 * Formats integer minor units (two decimal places, as the finance ledger) in
 * the obligation's own currency without floating point: the whole part is a
 * BigInt and the two minor digits replace the formatter's fraction part.
 */
export function formatMinorUnits(amountMinor: string, currency: string): string | null {
  if (!/^\d+$/.test(amountMinor) || !CURRENCY_PATTERN.test(currency)) return null;
  const minor = BigInt(amountMinor);
  const whole = minor / 100n;
  const fraction = (minor % 100n).toString().padStart(2, '0');
  try {
    const parts = new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      currencyDisplay: 'code',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).formatToParts(whole);
    return parts.map((part) => (part.type === 'fraction' ? fraction : part.value)).join('');
  } catch {
    return null;
  }
}

/** Plain-language refusal for each registered fine and appeal code. */
export function fineRefusalText(code: string | null): string {
  switch (code) {
    case 'LIBRARY_FINE_POLICY_NOT_PUBLISHED':
      return 'No fine policy is published for your school yet. Nothing was charged.';
    case 'LIBRARY_FINE_POLICY_UNBOUND':
      return 'This fine is not bound to a school fine policy, so it cannot be appealed here.';
    case 'LIBRARY_FINE_CURRENCY_MISMATCH':
      return 'The currency must match the school fine policy. Nothing was charged.';
    case 'LIBRARY_FINE_HEADROOM_EXCEEDED':
      return 'This amount is above what the policy still allows for this loan or loss. Nothing was charged.';
    case 'LIBRARY_FINE_SOURCE_INELIGIBLE':
      return 'This loan or loss cannot be fined under the school policy. Nothing was charged.';
    case 'LIBRARY_APPEAL_WINDOW_CLOSED':
      return 'The time to appeal this fine has passed.';
    default:
      return 'The school policy does not allow this. Nothing was changed.';
  }
}
