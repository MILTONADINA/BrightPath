import { createHash } from 'crypto';

/**
 * features/feature-09 FR-003 / US-09.3 (BP-COMMS-EMERGENCY-001, BP-BLUEPRINT-0298-R01,
 * BP-BLUEPRINT-0299-R01, BP-BLUEPRINT-0479-R03). Pure rules of the emergency incident.
 * An incident is an INITIATE step plus append-only steps; its state is derived from the
 * steps. State machine:
 *
 *   initiated --CONFIRM (a second, distinct person) | EXCEPTION (recorded reason)--> confirmed
 *   confirmed --ESCALATE--> escalated --ACKNOWLEDGE (recipient's own act)--> acknowledged
 *   any open state --CANCEL (false-alert containment)--> cancelled (no further escalation)
 *   acknowledged | cancelled --CLOSE (after-action reference)--> closed
 *
 * An acknowledgement is only an authenticated recipient act; push delivery or provider
 * acceptance never produces one. Message priority, role labels and channel admission
 * are not inputs here: none of them can open any transition.
 *
 * OPEN (LB-07-SCHOOL-FACTS, LB-08): who holds emergency authority and its alternates,
 * the approved templates and the legal basis are school/counsel facts not yet supplied.
 * Until they are, the workflow is not admitted and no template is approved.
 * OPEN: whether an escalated incident nobody acknowledges may close without a cancel is
 * not specified; it is refused (close needs an acknowledgement or a cancel).
 */

export type EmergencyStepKind =
  | 'INITIATE'
  | 'CONFIRM'
  | 'EXCEPTION'
  | 'ESCALATE'
  | 'ACKNOWLEDGE'
  | 'CANCEL'
  | 'CLOSE';

export type EmergencyState =
  | 'initiated'
  | 'confirmed'
  | 'escalated'
  | 'acknowledged'
  | 'cancelled'
  | 'closed';

export const EMERGENCY_INCIDENT_UNAVAILABLE = 'EMERGENCY_INCIDENT_UNAVAILABLE';
export const EMERGENCY_SCHOOL_UNAVAILABLE = 'EMERGENCY_SCHOOL_UNAVAILABLE';
export const EMERGENCY_STEP_NOT_ALLOWED = 'EMERGENCY_STEP_NOT_ALLOWED';
export const EMERGENCY_CANCELLED = 'EMERGENCY_CANCELLED';
export const EMERGENCY_CONFIRMER_NOT_DISTINCT =
  'EMERGENCY_CONFIRMER_NOT_DISTINCT';
export const EMERGENCY_REASON_REQUIRED = 'EMERGENCY_REASON_REQUIRED';
export const EMERGENCY_FALLBACK_REQUIRED = 'EMERGENCY_FALLBACK_REQUIRED';
export const EMERGENCY_AFTER_ACTION_REQUIRED = 'EMERGENCY_AFTER_ACTION_REQUIRED';
export const EMERGENCY_ACK_NOT_HUMAN = 'EMERGENCY_ACK_NOT_HUMAN';
export const EMERGENCY_ACK_NOT_RECIPIENT = 'EMERGENCY_ACK_NOT_RECIPIENT';
export const EMERGENCY_ACK_DUPLICATE = 'EMERGENCY_ACK_DUPLICATE';
export const EMERGENCY_TEMPLATE_NOT_APPROVED = 'EMERGENCY_TEMPLATE_NOT_APPROVED';
export const EMERGENCY_TEMPLATE_CLAIM_UNBACKED =
  'EMERGENCY_TEMPLATE_CLAIM_UNBACKED';
export const EMERGENCY_INTENT_REUSED = 'EMERGENCY_INTENT_REUSED';
export const EMERGENCY_CONCURRENT_STEP = 'EMERGENCY_CONCURRENT_STEP';
export const EMERGENCY_STEP_LIMIT = 'EMERGENCY_STEP_LIMIT';

/** Bounded read of one incident's steps; a further step past this is refused. */
export const MAX_EMERGENCY_STEPS = 1000;

/** The only acknowledgement source the workflow accepts. */
export const HUMAN_ACK_SOURCE = 'recipient_authenticated' as const;
export type EmergencyAckSource = typeof HUMAN_ACK_SOURCE;

/** States each step kind may be appended in. INITIATE creates the incident. */
export const ALLOWED_FROM: Record<EmergencyStepKind, readonly EmergencyState[]> =
  {
    INITIATE: [],
    CONFIRM: ['initiated'],
    EXCEPTION: ['initiated'],
    ESCALATE: ['confirmed', 'escalated', 'acknowledged'],
    ACKNOWLEDGE: ['escalated', 'acknowledged'],
    CANCEL: ['initiated', 'confirmed', 'escalated', 'acknowledged'],
    CLOSE: ['acknowledged', 'cancelled'],
  };

/**
 * No school-approved emergency template exists (LB-07-SCHOOL-FACTS). The list stays
 * empty until the school's signed template version is supplied; every key is refused.
 */
export const APPROVED_EMERGENCY_TEMPLATES: readonly string[] = [];

/** Claims a template may make only with current incident evidence. */
export const EVIDENCE_REQUIRED_CLAIMS = [
  'everyone_safe',
  'police_present',
  'site_closed',
  'incident_closed',
  'next_update_at',
] as const;

const RESTRICTED_KEY_PATTERN =
  /(safe|police|clos(ed|ure)|next[_-]?update|all[_-]?clear)/i;

/** The claims current incident evidence backs. No evidence source is defined yet. */
export type EmergencyClaimEvidence = ReadonlySet<string>;
export const NO_INCIDENT_EVIDENCE: EmergencyClaimEvidence = new Set<string>();

export interface EmergencyStepRow {
  id: string;
  incident_id: string;
  seq: number;
  kind: string;
  actor_id: string;
  recipient_ids: string[];
  ack_source: string | null;
  created_at: Date;
}

export interface EmergencyViolation {
  code: string;
  status: 'conflict' | 'forbidden' | 'unprocessable';
}

export function deriveEmergencyState(
  steps: readonly Pick<EmergencyStepRow, 'seq' | 'kind'>[],
): EmergencyState {
  let state: EmergencyState = 'initiated';
  for (const step of [...steps].sort((a, b) => a.seq - b.seq)) {
    if (step.kind === 'CONFIRM' || step.kind === 'EXCEPTION') {
      state = 'confirmed';
    } else if (step.kind === 'ESCALATE') {
      state = state === 'acknowledged' ? 'acknowledged' : 'escalated';
    } else if (step.kind === 'ACKNOWLEDGE') {
      state = 'acknowledged';
    } else if (step.kind === 'CANCEL') {
      state = 'cancelled';
    } else if (step.kind === 'CLOSE') {
      state = 'closed';
    }
  }
  return state;
}

export interface EmergencyTransitionInput {
  kind: EmergencyStepKind;
  actorId: string;
  initiatedBy: string;
  reason?: string | null;
  manualFallbackRef?: string | null;
  afterActionRef?: string | null;
  ackSource?: string | null;
}

/** Returns the reason a step may not be appended, or null when it may. */
export function emergencyTransitionViolation(
  input: EmergencyTransitionInput,
  steps: readonly EmergencyStepRow[],
): EmergencyViolation | null {
  if (steps.length >= MAX_EMERGENCY_STEPS) {
    return { code: EMERGENCY_STEP_LIMIT, status: 'conflict' };
  }
  const state = deriveEmergencyState(steps);
  if (!ALLOWED_FROM[input.kind].includes(state)) {
    const code =
      state === 'cancelled' && input.kind === 'ESCALATE'
        ? EMERGENCY_CANCELLED
        : EMERGENCY_STEP_NOT_ALLOWED;
    return { code, status: 'conflict' };
  }
  switch (input.kind) {
    case 'CONFIRM':
      return isDistinctConfirmer(input.actorId, input.initiatedBy, steps)
        ? null
        : { code: EMERGENCY_CONFIRMER_NOT_DISTINCT, status: 'forbidden' };
    case 'EXCEPTION':
    case 'CANCEL':
      return hasText(input.reason)
        ? null
        : { code: EMERGENCY_REASON_REQUIRED, status: 'unprocessable' };
    case 'ESCALATE':
      return hasText(input.manualFallbackRef)
        ? null
        : { code: EMERGENCY_FALLBACK_REQUIRED, status: 'unprocessable' };
    case 'ACKNOWLEDGE':
      return acknowledgementViolation(input, steps);
    case 'CLOSE':
      return hasText(input.afterActionRef)
        ? null
        : { code: EMERGENCY_AFTER_ACTION_REQUIRED, status: 'unprocessable' };
    default:
      return { code: EMERGENCY_STEP_NOT_ALLOWED, status: 'conflict' };
  }
}

/** The confirmer is a second person: not the initiator and not a prior confirmer. */
export function isDistinctConfirmer(
  actorId: string,
  initiatedBy: string,
  steps: readonly Pick<EmergencyStepRow, 'kind' | 'actor_id'>[],
): boolean {
  if (actorId === initiatedBy) return false;
  return !steps.some((s) => s.kind === 'CONFIRM' && s.actor_id === actorId);
}

function acknowledgementViolation(
  input: EmergencyTransitionInput,
  steps: readonly EmergencyStepRow[],
): EmergencyViolation | null {
  if (input.ackSource !== HUMAN_ACK_SOURCE) {
    return { code: EMERGENCY_ACK_NOT_HUMAN, status: 'forbidden' };
  }
  const recipients = new Set(
    steps.filter((s) => s.kind === 'ESCALATE').flatMap((s) => s.recipient_ids),
  );
  if (!recipients.has(input.actorId)) {
    return { code: EMERGENCY_ACK_NOT_RECIPIENT, status: 'forbidden' };
  }
  const already = steps.some(
    (s) => s.kind === 'ACKNOWLEDGE' && s.actor_id === input.actorId,
  );
  return already ? { code: EMERGENCY_ACK_DUPLICATE, status: 'conflict' } : null;
}

/**
 * Push delivery, provider acceptance and read receipts are not human acknowledgement:
 * there is no event that converts into an ACKNOWLEDGE step. Always null.
 */
export function acknowledgementFromDeliveryEvent(_event: {
  channel: string;
  status: string;
}): null {
  return null;
}

/**
 * A template may not claim safety, police presence, closure or a next update unless
 * current incident evidence backs the claim; a template must also be school-approved.
 */
export function templateClaimViolation(
  templateKey: string | null | undefined,
  claims: readonly string[],
  evidence: EmergencyClaimEvidence,
): EmergencyViolation | null {
  const unbacked = claims.some(
    (claim) =>
      (EVIDENCE_REQUIRED_CLAIMS as readonly string[]).includes(claim) &&
      !evidence.has(claim),
  );
  const keyClaims = templateKey ? RESTRICTED_KEY_PATTERN.test(templateKey) : false;
  if (unbacked || (keyClaims && evidence.size === 0)) {
    return { code: EMERGENCY_TEMPLATE_CLAIM_UNBACKED, status: 'unprocessable' };
  }
  const unknownClaim = claims.some(
    (claim) => !(EVIDENCE_REQUIRED_CLAIMS as readonly string[]).includes(claim),
  );
  if (unknownClaim) {
    return { code: EMERGENCY_TEMPLATE_CLAIM_UNBACKED, status: 'unprocessable' };
  }
  if (templateKey && !APPROVED_EMERGENCY_TEMPLATES.includes(templateKey)) {
    return { code: EMERGENCY_TEMPLATE_NOT_APPROVED, status: 'unprocessable' };
  }
  return null;
}

export function emergencyDigest(parts: readonly unknown[]): string {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

function hasText(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}
