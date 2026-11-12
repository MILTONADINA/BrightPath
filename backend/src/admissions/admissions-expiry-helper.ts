import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { tenantWallClockToUtc } from '../common/tenant-timezone.util';
import { ExpiryHold } from './admissions-expiry-hold';

export interface OfferExpiryView {
  id: string;
  application_id: string;
  offer_version: number;
  offer_state: string;
  expires_at: Date;
  expired_at: Date | null;
  local_deadline: Date;
}

export interface ExpiryResult {
  offer: OfferExpiryView;
  transitioned: boolean;
  /** Set when a due offer was held (pending appeal or accommodation not CLEAR). */
  held_by?: ExpiryHold;
}

export function notFound(): DomainException {
  return new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Offer not found.');
}

export function policyNotConfigured(): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_POLICY_NOT_CONFIGURED,
    'No approved expiry policy is configured for this school.',
  );
}

export function toExpiryView(row: OfferExpiryView): OfferExpiryView {
  return {
    id: row.id,
    application_id: row.application_id,
    offer_version: row.offer_version,
    offer_state: row.offer_state,
    expires_at: row.expires_at,
    expired_at: row.expired_at,
    local_deadline: row.local_deadline,
  };
}

/** The view of an offer this evaluation just moved to EXPIRED at `now`. */
export function expiredView(
  row: OfferExpiryView,
  expiredAt: Date,
): OfferExpiryView {
  return toExpiryView({
    ...row,
    offer_state: 'EXPIRED',
    expired_at: expiredAt,
  });
}

/**
 * The instant the school-local calendar day of `localDeadline` has ended, in the
 * tenant's IANA zone. `localDeadline` is a @db.Date, so its UTC calendar date is
 * the school-local date; the day ends at local midnight of the following day.
 */
function localDeadlineEndUtc(timezone: string, localDeadline: Date): Date {
  const day = localDeadline.toISOString().slice(0, 10);
  const next = new Date(`${day}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return tenantWallClockToUtc(
    timezone,
    `${next.toISOString().slice(0, 10)}T00:00`,
  );
}

/**
 * Expiry is due only when BOTH the absolute expiry instant and the school-local
 * deadline day have passed, on the server clock supplied by the caller. A device
 * clock or a failed message is never an input.
 */
export function isOfferDue(
  row: Pick<OfferExpiryView, 'expires_at' | 'local_deadline'>,
  timezone: string,
  now: Date,
): boolean {
  return (
    now.getTime() >= row.expires_at.getTime() &&
    now.getTime() >= localDeadlineEndUtc(timezone, row.local_deadline).getTime()
  );
}
