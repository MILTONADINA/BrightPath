import {
  auditFactsFromResponse,
  isRecord,
  matchesAuditMutation,
  responsePayload,
  type MutationExchange,
} from './audit-correlation';

export interface AttendancePolicyObservation {
  phase: 'draft' | 'publish';
  actorId: string;
  policyId: string;
  versionNo: number;
  requestedAt: number;
  completedAt: number;
}

/** Observe the actual policy response; a draft is intentionally NOT an audited mutation. */
export function attendancePolicyFromExchange(
  phase: AttendancePolicyObservation['phase'],
  actorId: string,
  exchange: MutationExchange
): AttendancePolicyObservation {
  const body = responsePayload(exchange.responseBody);
  const path =
    phase === 'draft'
      ? '/api/v1/attendance/policies'
      : `/api/v1/attendance/policies/${body.id}/publish`;
  if (
    !actorId.trim() ||
    typeof body.id !== 'string' ||
    !body.id.trim() ||
    !Number.isInteger(body.version_no) ||
    Number(body.version_no) < 1 ||
    exchange.path !== path ||
    body.status !== (phase === 'draft' ? 'draft' : 'published') ||
    !isRecord(exchange.requestBody) ||
    typeof exchange.requestBody.intent_id !== 'string' ||
    !exchange.requestBody.intent_id.trim() ||
    (phase === 'publish' && body.published_by !== actorId) ||
    !Number.isFinite(exchange.requestedAt) ||
    exchange.requestedAt <= 0 ||
    !Number.isFinite(exchange.completedAt) ||
    exchange.completedAt < exchange.requestedAt
  )
    throw new Error('Invalid attendance policy exchange');
  return {
    phase,
    actorId,
    policyId: body.id,
    versionNo: Number(body.version_no),
    requestedAt: exchange.requestedAt,
    completedAt: exchange.completedAt,
  };
}

/**
 * CTO-ATTENDANCE-AUDIT-001: draft has zero facts; authoritative publish has exactly one.
 * The required event/resource are declared in workflow-contract.registry.ts:43,62.
 * This is the required contract, NOT a claim that its missing audit_logs writer exists.
 */
export function requirePolicyAuditFacts(
  observation: AttendancePolicyObservation,
  response: unknown
): Record<string, unknown> | undefined {
  const body = responsePayload(response);
  if (!isRecord(body.meta) || body.meta.hasMore !== false || body.meta.nextCursor !== null) {
    throw new Error('Policy audit cardinality requires a complete search page');
  }
  const facts = auditFactsFromResponse(response);
  if (observation.phase === 'draft') {
    if (facts.length !== 0)
      throw new Error('CTO-ATTENDANCE-AUDIT-001: DRAFT produces no audit fact');
    return undefined;
  }
  if (facts.length !== 1) {
    throw new Error(
      'NOT_PROVEN: authoritative policy publication requires exactly one audit_logs fact'
    );
  }
  const fact = facts[0];
  if (
    !matchesAuditMutation(fact, {
      actorId: observation.actorId,
      action: 'workflow.transition.committed',
      resourceType: 'attendance_policy_version',
      resourceId: observation.policyId,
      requestedAt: observation.requestedAt,
      completedAt: observation.completedAt,
    })
  )
    throw new Error(
      'NOT_PROVEN: policy publication requires a correlated actor/event/resource/time audit fact'
    );
  return fact;
}
