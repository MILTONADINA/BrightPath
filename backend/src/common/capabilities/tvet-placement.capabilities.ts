/**
 * feature-92 (TVET placement) capability vocabulary. Capability ids only: no
 * role label, rank or wildcard grants any of them. Grants stay deny-by-default
 * under OWNER-GRANT-001: an operation gated by one of these refuses with
 * PLACEMENT.CAPABILITY.UNGRANTED until a grant source reports it for the
 * actor in the placement's leaf school.
 */
export const TVET_PLACEMENT_CAPABILITIES = [
  'placement.supervisor.assign',
  'placement.dispute.adjudicate',
  'placement.assessment.schema.publish',
  'placement.assessment.record',
  'placement.outcome.record',
  'placement.result.publish',
  'placement.result.appeal.open',
  'placement.result.appeal.resolve',
  'placement.case.open',
  'placement.case.route',
  'placement.case.read',
  'placement.log.offline_accept',
  'placement.evidence.read',
  'placement.outcome.read',
  'placement.result.appeal.read',
] as const;

export type TvetPlacementCapability =
  (typeof TVET_PLACEMENT_CAPABILITIES)[number];
