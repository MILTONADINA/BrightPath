import { tenantWallClockToUtc } from '../common/tenant-timezone.util';

/**
 * Accessible admission decision / offer notice (FR-004 BP-BLUEPRINT-0197, FR-006,
 * FR-011). Pure and server-side: the school's IANA timezone and the stored rows
 * are the only inputs, so the rendered deadline is identical whatever offset the
 * reader's device uses; no client clock is ever read. The notice names the
 * current decision and offer versions and the right to appeal. It carries no
 * applicant identity, contact data, reasons text, score or evidence content.
 * Plain text lines in a fixed reading order (no colour, image or layout meaning)
 * so screen readers, SMS and print render the same content. English only until
 * an approved language catalogue exists.
 */

export interface NoticeDecisionInput {
  id: string;
  decision_version: number;
  outcome: string;
}

export interface NoticeOfferInput {
  id: string;
  offer_version: number;
  offer_state: string;
  expires_at: Date;
  /** @db.Date: its UTC calendar date is the school-local deadline date. */
  local_deadline: Date;
}

export interface ComposeNoticeInput {
  kind: 'DECISION' | 'OFFER';
  decision: NoticeDecisionInput;
  /** The current (highest-version) offer of the application, if any. */
  currentOffer: NoticeOfferInput | null;
  /** Version of the offer the event was about, when it was an offer event. */
  eventOfferVersion: number | null;
  timezone: string;
}

export interface NoticeDeadline {
  timezone: string;
  local_date: string;
  /** Last moment to respond, school-local wall clock "YYYY-MM-DD HH:mm". */
  respond_by_local: string;
  respond_by_utc: string;
}

export interface AdmissionNotice {
  kind: 'DECISION' | 'OFFER';
  format: 'PLAIN_TEXT';
  language: 'en';
  decision_id: string;
  decision_version: number;
  offer_id: string | null;
  offer_version: number | null;
  offer_state: string | null;
  /** True when the event's offer has been replaced by a later version. */
  supersedes_earlier_version: boolean;
  deadline: NoticeDeadline | null;
  appeal: { available: true; decision_id: string; decision_version: number };
  lines: string[];
}

const OUTCOME_TEXT: Readonly<Record<string, string>> = {
  ADMIT: 'Admitted',
  REJECT: 'Not admitted',
};

/** "YYYY-MM-DD HH:mm" wall clock of `instant` in `timezone` (throws on a bad zone). */
export function formatInZone(instant: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const part = (type: string) =>
    parts.find((entry) => entry.type === type)?.value ?? '00';
  return `${part('year')}-${part('month')}-${part('day')} ${part('hour')}:${part('minute')}`;
}

/** End of the school-local deadline day (local midnight that follows it), in UTC. */
function localDayEndUtc(timezone: string, localDeadline: Date): Date {
  const next = new Date(
    `${localDeadline.toISOString().slice(0, 10)}T00:00:00Z`,
  );
  next.setUTCDate(next.getUTCDate() + 1);
  return tenantWallClockToUtc(
    timezone,
    `${next.toISOString().slice(0, 10)}T00:00`,
  );
}

/**
 * The offer stays open until BOTH its expiry instant and its school-local
 * deadline day have passed (same rule as FR-010 expiry), so the last moment to
 * respond is the later of the two.
 */
export function offerDeadline(
  offer: NoticeOfferInput,
  timezone: string,
): NoticeDeadline {
  const dayEnd = localDayEndUtc(timezone, offer.local_deadline);
  const last =
    dayEnd.getTime() > offer.expires_at.getTime() ? dayEnd : offer.expires_at;
  // A day end is reported as 23:59 of the deadline day, not 00:00 of the next.
  const lastShown =
    last === dayEnd ? new Date(dayEnd.getTime() - 60_000) : last;
  return {
    timezone,
    local_date: offer.local_deadline.toISOString().slice(0, 10),
    respond_by_local: formatInZone(lastShown, timezone),
    respond_by_utc: last.toISOString(),
  };
}

export function composeAdmissionNotice(
  input: ComposeNoticeInput,
): AdmissionNotice {
  const { decision, currentOffer, timezone } = input;
  const outcome = OUTCOME_TEXT[decision.outcome] ?? 'Decision recorded';
  const deadline =
    currentOffer && currentOffer.offer_state === 'ISSUED'
      ? offerDeadline(currentOffer, timezone)
      : null;
  const supersedes =
    input.eventOfferVersion !== null &&
    currentOffer !== null &&
    currentOffer.offer_version > input.eventOfferVersion;

  const lines = [
    `Admission decision version ${decision.decision_version}: ${outcome}.`,
  ];
  if (currentOffer) {
    lines.push(
      `Current offer version ${currentOffer.offer_version} (${currentOffer.offer_state.toLowerCase()}).`,
    );
    if (currentOffer.offer_version > 1 || supersedes) {
      lines.push(
        'This notice replaces earlier offer terms. Earlier versions stay in your record.',
      );
    }
  }
  if (deadline) {
    lines.push(
      `Respond by ${deadline.respond_by_local}, school time (${deadline.timezone}).`,
    );
  }
  lines.push(
    `You can appeal this decision. Quote decision reference ${decision.id}, version ${decision.decision_version}.`,
    'This notice shows the current version. Earlier versions stay in the record.',
  );

  return {
    kind: input.kind,
    format: 'PLAIN_TEXT',
    language: 'en',
    decision_id: decision.id,
    decision_version: decision.decision_version,
    offer_id: currentOffer?.id ?? null,
    offer_version: currentOffer?.offer_version ?? null,
    offer_state: currentOffer?.offer_state ?? null,
    supersedes_earlier_version: supersedes,
    deadline,
    appeal: {
      available: true,
      decision_id: decision.id,
      decision_version: decision.decision_version,
    },
    lines,
  };
}
