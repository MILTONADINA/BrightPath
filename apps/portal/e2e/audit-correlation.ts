/** R6 / BP-AUDIT-SEARCH-001: bind one server audit fact to this journey's request. */
export interface AuditMutation {
  actorId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  requestedAt: number;
  completedAt: number;
}

export type AuditedJourneyMutation = 'learner-commit' | 'grade-submit';

export interface MutationExchange {
  path: string;
  requestBody: unknown;
  responseBody: unknown;
  requestedAt: number;
  completedAt: number;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The global ResponseInterceptor adds one envelope around the handler's body. */
export function responsePayload(value: unknown): Record<string, unknown> {
  if (isRecord(value) && value.success === true) value = value.data;
  if (!isRecord(value)) throw new Error('Expected an object response from the journey request');
  return value;
}

function requiredString(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Missing mutation identity');
  return value;
}

/**
 * Bindings come from the backend writers, not from guessed draft audit names:
 * learner-batch-item-record.helper.ts:58-69 -> learner-batch-audit.helper.ts:58-66;
 * academic-publication-intent.helper.ts:103-112, grade-submission.service.ts:82,
 * and academic-publication.capabilities.ts:17 (submit's ref is the REQUEST intent).
 */
export function mutationFromExchange(
  kind: AuditedJourneyMutation,
  actorId: string,
  exchange: MutationExchange
): AuditMutation {
  const body = responsePayload(exchange.responseBody);
  let action: string;
  let resourceType: string;
  let resourceId: string;
  if (kind === 'learner-commit') {
    action = 'learner_batch.committed_item';
    resourceType = 'learner_batch';
    resourceId = requiredString(body.batch_id);
    if (
      exchange.path !== `/api/v1/enrollments/batches/${resourceId}/commit` ||
      body.state !== 'committed'
    ) {
      throw new Error('The learner commit response does not identify this committed batch');
    }
  } else {
    action = 'academic-publication.grade.submit';
    resourceType = 'AcademicPublication';
    if (!isRecord(exchange.requestBody)) throw new Error('Missing grade submission request');
    resourceId = requiredString(exchange.requestBody.intent_id);
    if (
      exchange.path !== '/api/v1/academic-publication/grades/submissions' ||
      requiredString(exchange.requestBody.assessment_id) !== body.assessment_id ||
      !Array.isArray(body.versions) ||
      body.versions.length === 0 ||
      !body.versions.every((version: unknown) => isRecord(version) && version.state === 'SUBMITTED')
    ) {
      throw new Error('The grade response does not identify this submitted cohort');
    }
  }
  const mutation = {
    actorId: requiredString(actorId),
    action,
    resourceType,
    resourceId,
    requestedAt: exchange.requestedAt,
    completedAt: exchange.completedAt,
  };
  if (!validWindow(mutation)) throw new Error('Missing or invalid journey request time window');
  return mutation;
}

function validWindow(mutation: AuditMutation): boolean {
  return (
    Number.isFinite(mutation.requestedAt) &&
    Number.isFinite(mutation.completedAt) &&
    mutation.requestedAt > 0 &&
    mutation.completedAt >= mutation.requestedAt
  );
}

/** Every binding must hold on the SAME successful fact, at full timestamp precision. */
export function matchesAuditMutation(row: unknown, mutation: AuditMutation): boolean {
  if (!isRecord(row) || !validWindow(mutation)) return false;
  if (
    ![mutation.actorId, mutation.action, mutation.resourceType, mutation.resourceId].every(
      (value) => value.trim()
    )
  ) {
    return false;
  }
  const createdAt = typeof row.created_at === 'string' ? Date.parse(row.created_at) : NaN;
  return (
    typeof row.id === 'string' &&
    row.id.length > 0 &&
    row.user_id === mutation.actorId &&
    row.action === mutation.action &&
    row.resource_type === mutation.resourceType &&
    row.resource_id === mutation.resourceId &&
    row.status === 'success' &&
    Number.isFinite(createdAt) &&
    createdAt >= mutation.requestedAt &&
    createdAt <= mutation.completedAt
  );
}

export function auditFactsFromResponse(value: unknown): Record<string, unknown>[] {
  const body = responsePayload(value);
  if (!Array.isArray(body.data) || !body.data.every(isRecord)) {
    throw new Error('Expected the audit search handler page, not an arbitrary response');
  }
  return body.data;
}
