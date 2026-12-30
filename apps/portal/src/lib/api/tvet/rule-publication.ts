/** Feature 91 (J160, J162): competency rule versions and outcome invalidations. */
import { backendApi } from '../backendApi';

export type RequestFamily = 'competency-rule-requests' | 'outcome-invalidation-requests';

export interface GovernedRequest {
  id: string;
  author_id: string;
  payload: Record<string, unknown>;
  decision: string | null;
  review_reason?: string | null;
}

export interface RulePublication {
  id: string;
  version_no: number;
  accreditor_ref: string;
  effective_from: string | null;
}

export interface Invalidation {
  invalidation: { id: string; reason: string };
  reviews: { id: string; changes: Record<string, unknown> }[];
  review_state: string;
}

export interface Decision {
  intent_id: string;
  organization_id: string;
  reason: string;
  evidence_ref: string;
}

export interface Effective extends Decision {
  effective_from: string;
  effective_until?: string;
}

export interface RuleRequest extends Effective {
  programme_id: string;
  rule_key: string;
  base_version: number;
  certification_rule_version_id: string;
  accreditor_ref: string;
  mapping_evidence_ref: string;
  definition: Record<string, unknown>;
}

export interface InvalidationRequest extends Effective {
  outcome_id: string;
  expected_rule_version_id: string;
}

export async function listRequests(
  family: RequestFamily,
  organizationId: string,
  afterId?: string,
): Promise<{ data: GovernedRequest[]; next_cursor: string | null }> {
  // The envelope client unwraps `data` when the body is a page; keep both shapes.
  const response = await backendApi.get(`/tvet/${family}`, {
    params: { organization_id: organizationId, after_id: afterId, limit: 25 },
  });
  const body = response.data as
    | GovernedRequest[]
    | { data: GovernedRequest[]; next_cursor: string | null };
  if (!Array.isArray(body)) return body;
  const meta = (response as { meta?: { next_cursor?: string | null } }).meta;
  return { data: body, next_cursor: meta?.next_cursor ?? null };
}

export async function submitRule(request: RuleRequest): Promise<void> {
  await backendApi.post('/tvet/competency-rule-requests', request);
}

export async function submitInvalidation(request: InvalidationRequest): Promise<void> {
  await backendApi.post('/tvet/outcome-invalidation-requests', request);
}

export async function reviewRequest(
  family: RequestFamily,
  requestId: string,
  body: Decision & { decision: 'approve' | 'reject' },
): Promise<void> {
  await backendApi.post(`/tvet/${family}/${encodeURIComponent(requestId)}/review`, body);
}

export async function listRulePublications(
  organizationId: string,
  programmeId: string,
  ruleKey: string,
): Promise<RulePublication[]> {
  const response = await backendApi.get('/tvet/competency-rule-publications', {
    params: { organization_id: organizationId, programme_id: programmeId, rule_key: ruleKey },
  });
  const body = response.data as RulePublication[] | { data: RulePublication[] };
  return Array.isArray(body) ? body : body.data;
}

export async function readInvalidation(id: string, organizationId: string): Promise<Invalidation> {
  const { data } = await backendApi.get(`/tvet/outcome-invalidations/${encodeURIComponent(id)}`, {
    params: { organization_id: organizationId },
  });
  return data;
}

export async function recordFollowUp(
  id: string,
  body: Decision & { follow_up_ref: string },
): Promise<void> {
  await backendApi.post(`/tvet/outcome-invalidations/${encodeURIComponent(id)}/reviews`, body);
}
