/**
 * Venue and venue-evidence API (US-87.4).
 *
 * Schedulability is decided by the backend at scheduling/publication time.
 * The helpers here only describe evidence the UI was given; with no evidence
 * read available they deny (unschedulable) rather than assume approval.
 */
import { asArray, getJson, postIntent } from './http';
import {
  VENUE_EVIDENCE_KINDS,
  type ExamVenueRow,
  type VenueEvidenceKind,
  type VenueEvidenceRow,
} from './types';

const BASE = '/university/exams/venues';

/** Evidence ending within this window is flagged as expiring soon. */
export const EVIDENCE_EXPIRY_WARNING_DAYS = 14;

export async function listExamVenues(): Promise<ExamVenueRow[]> {
  return asArray<ExamVenueRow>(await getJson<unknown>(BASE));
}

export interface RecordEvidenceInput {
  evidence_kind: VenueEvidenceKind;
  evidence_ref: string;
  valid_from: string;
  valid_until: string;
}

export function recordVenueEvidence(
  venueId: string,
  input: RecordEvidenceInput,
  intentId: string,
): Promise<VenueEvidenceRow> {
  return postIntent<VenueEvidenceRow>(
    `${BASE}/${encodeURIComponent(venueId)}/evidence`,
    intentId,
    { ...input },
  );
}

export function withdrawVenueEvidence(
  evidenceId: string,
  intentId: string,
): Promise<{ id: string; withdrawn: boolean }> {
  return postIntent(
    `${BASE}/evidence/${encodeURIComponent(evidenceId)}/withdraw`,
    intentId,
  );
}

export type EvidenceKindState =
  | { kind: VenueEvidenceKind; state: 'current'; validUntil: string }
  | { kind: VenueEvidenceKind; state: 'expiring'; validUntil: string }
  | { kind: VenueEvidenceKind; state: 'missing' };

export interface VenueSchedulability {
  schedulable: boolean;
  /** Human-readable reason; always set when `schedulable` is false. */
  reason: string | null;
  kinds: EvidenceKindState[];
  evidenceReadable: boolean;
}

/**
 * Presentation-only summary of a venue's evidence at `now`. The backend
 * remains authoritative; nominal capacity never overrides missing evidence.
 */
export function describeVenue(
  venue: ExamVenueRow,
  now: Date = new Date(),
): VenueSchedulability {
  if (!venue.evidence) {
    return {
      schedulable: false,
      reason:
        'Evidence status cannot be read on this screen yet, so the venue is treated as unschedulable.',
      kinds: VENUE_EVIDENCE_KINDS.map((kind) => ({ kind, state: 'missing' })),
      evidenceReadable: false,
    };
  }
  const warnAt = now.getTime() + EVIDENCE_EXPIRY_WARNING_DAYS * 86_400_000;
  const kinds: EvidenceKindState[] = VENUE_EVIDENCE_KINDS.map((kind) => {
    const current = (venue.evidence ?? [])
      .filter(
        (e) =>
          e.evidence_kind === kind &&
          e.withdrawn_at === null &&
          new Date(e.valid_from).getTime() <= now.getTime() &&
          new Date(e.valid_until).getTime() > now.getTime(),
      )
      .sort((a, b) => b.valid_until.localeCompare(a.valid_until))[0];
    if (!current) return { kind, state: 'missing' };
    const expiring = new Date(current.valid_until).getTime() <= warnAt;
    return {
      kind,
      state: expiring ? 'expiring' : 'current',
      validUntil: current.valid_until,
    };
  });
  const missing = kinds.filter((k) => k.state === 'missing').map((k) => k.kind);
  let reason: string | null = null;
  if (!venue.is_active) reason = 'Venue is inactive.';
  else if (!venue.capacity || venue.capacity < 1)
    reason = 'Venue has no positive capacity.';
  else if (missing.length > 0)
    reason = `No current evidence for: ${missing.map(evidenceLabel).join(', ')}.`;
  return { schedulable: reason === null, reason, kinds, evidenceReadable: true };
}

export function evidenceLabel(kind: string): string {
  switch (kind) {
    case 'accessibility':
      return 'Accessibility approval';
    case 'safety_inspection':
      return 'Safety inspection';
    case 'power':
      return 'Power';
    case 'equipment':
      return 'Equipment';
    default:
      return kind;
  }
}
