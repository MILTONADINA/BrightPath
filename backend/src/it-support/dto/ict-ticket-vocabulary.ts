/**
 * Closed ticket vocabularies, defined once in the backend (FR-002, FR-008,
 * edge case "status: on_hold"). DTOs, Swagger and the DB CHECK constraints
 * in the staged migration use exactly these values.
 */

/** Status: `on_hold` exists only in the legacy portal type and is rejected. */
export const ICT_TICKET_STATUSES = [
  'open',
  'in_progress',
  'resolved',
  'closed',
] as const;
export type IctTicketStatus = (typeof ICT_TICKET_STATUSES)[number];

export const ICT_TICKET_PRIORITIES = [
  'low',
  'normal',
  'high',
  'critical',
] as const;
export type IctTicketPriority = (typeof ICT_TICKET_PRIORITIES)[number];

/**
 * Category: the spec requires a closed vocabulary but names no values. These
 * are the values the live portal already offers (TicketDialog.tsx); recorded
 * as an open question in the stage notes. `account` is an incident category
 * only: it never routes into identity recovery (FR-015).
 */
export const ICT_TICKET_CATEGORIES = [
  'hardware',
  'software',
  'network',
  'email',
  'security',
  'account',
  'other',
] as const;
export type IctTicketCategory = (typeof ICT_TICKET_CATEGORIES)[number];

/** Statuses that close a ticket and therefore record an evidence class. */
export const ICT_TICKET_CLOSING_STATUSES: readonly IctTicketStatus[] = [
  'resolved',
  'closed',
];

/** Statuses counted as unresolved by the dashboard and assignable. */
export const ICT_TICKET_OPEN_STATUSES: readonly IctTicketStatus[] = [
  'open',
  'in_progress',
];

/**
 * Closure evidence class (edge case "Closing ... without provider evidence").
 * Without an evidence reference closure never claims a provider effect.
 */
export const ICT_RESOLUTION_EVIDENCE_CLASSES = [
  'RESOLVED_LOCALLY_NO_PROVIDER_EFFECT_EVIDENCED',
  'EVIDENCE_REFERENCED',
] as const;
export type IctResolutionEvidenceClass =
  (typeof ICT_RESOLUTION_EVIDENCE_CLASSES)[number];

export const ICT_RESOLUTION_EVIDENCE_LABEL: Record<
  IctResolutionEvidenceClass,
  string
> = {
  RESOLVED_LOCALLY_NO_PROVIDER_EFFECT_EVIDENCED:
    'resolved locally, no provider effect evidenced',
  EVIDENCE_REFERENCED: 'resolved with a recorded evidence reference',
};

/** Escalation class a ticket was screened into (FR-015 incident-only). */
export const ICT_TICKET_ESCALATION_CLASSES = [
  'NONE',
  'IDENTITY_RECOVERY_REQUEST',
  'IMPERSONATION_REQUEST',
  'PRODUCTION_ACCESS_REQUEST',
  'SECRET_REQUEST',
] as const;
export type IctTicketEscalationClass =
  (typeof ICT_TICKET_ESCALATION_CLASSES)[number];

/** DTO bounds mirrored by DB CHECKs. */
export const ICT_TICKET_BOUNDS = {
  TITLE_MAX: 120,
  DESCRIPTION_MAX: 4000,
  RESOLUTION_NOTE_MAX: 2000,
  EVIDENCE_REF_MAX: 128,
} as const;

/** Opaque evidence reference: no URL, no whitespace, no credential shape. */
export const ICT_EVIDENCE_REF_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
