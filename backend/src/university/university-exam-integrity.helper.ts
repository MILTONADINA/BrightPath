/**
 * FR-018 integrity vocabulary. A suspicion is never a proven finding: the only
 * status a suspicion can hold is 'suspected'. A substitution attempt is 'denied'.
 */
export const INCIDENT_KINDS = [
  'suspicion',
  'seat_substitution',
  'learner_substitution',
  'exam_version_substitution',
] as const;

export type IncidentKind = (typeof INCIDENT_KINDS)[number];

export type IncidentStatus = 'suspected' | 'denied';

export const HANDOVER_KINDS = ['paper', 'digital'] as const;

export type HandoverKind = (typeof HANDOVER_KINDS)[number];

export function incidentStatusFor(kind: IncidentKind): IncidentStatus {
  return kind === 'suspicion' ? 'suspected' : 'denied';
}

/**
 * Ordinary incident projection: no evidence reference, no custodian and no
 * recorder identity. Evidence stays in its own restricted partition.
 */
export function projectIncident(row: {
  id: string;
  timetable_id: string;
  registration_id: string;
  incident_kind: string;
  incident_status: string;
  created_at: Date;
}) {
  return {
    id: row.id,
    timetable_id: row.timetable_id,
    registration_id: row.registration_id,
    incident_kind: row.incident_kind,
    incident_status: row.incident_status,
    created_at: row.created_at,
  };
}
