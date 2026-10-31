/**
 * A replay is the same intent only when its payload is the same too. The
 * fields below are the ones a stored row keeps; a caller lists only those its
 * operation writes, normalised the way the row stores them (absent => null).
 */
export interface ReplayPayload {
  recipient_ref?: string | null;
  verification_ref?: string | null;
  reason?: string | null;
  summary?: string | null;
  kind?: string;
  student_id?: string | null;
  location_present?: boolean;
  stop_label?: string | null;
  captured_at?: Date;
}

export interface StoredReplayRow {
  recipient_ref?: string | null;
  verification_ref?: string | null;
  reason?: string | null;
  summary?: string | null;
  kind?: string;
  student_id?: string | null;
  location_present: boolean;
  stop_label: string | null;
  captured_at: Date;
}

const REPLAY_FIELDS = [
  'recipient_ref',
  'verification_ref',
  'reason',
  'summary',
  'kind',
  'student_id',
  'location_present',
  'stop_label',
] as const;

/** True when every field the request carries equals the stored row's value. */
export function replayPayloadMatches(
  prior: StoredReplayRow,
  expected: ReplayPayload,
): boolean {
  const { captured_at } = expected;
  if (captured_at && prior.captured_at.getTime() !== captured_at.getTime()) {
    return false;
  }
  return REPLAY_FIELDS.every(
    (field) =>
      expected[field] === undefined || prior[field] === expected[field],
  );
}

/** The location fields as the custody and incident tables store them. */
export function storedLocation(
  locationPresent: boolean | undefined,
  stopLabel: string | null | undefined,
): Pick<ReplayPayload, 'location_present' | 'stop_label'> {
  const present = locationPresent === true;
  return {
    location_present: present,
    stop_label: present ? (stopLabel ?? null) : null,
  };
}
