/** Feature 91 (J160, J162): competency rule versions and outcome invalidations. */
import { backendApi } from '../backendApi';

export type RequestFamily = 'competency-rule-requests' | 'outcome-invalidation-requests';

export interface GovernedRequest {
  id: string;
  author_id: string;
  payload: Record<string, unknown>;
  decision: string | null;
  review_reason?: string | null;
  /** Named for a reviewer's rule requests only. */
  subject?: { programme: string; certification_version: string } | null;
}

export interface VoidedResults {
  requested_by: string | null;
  total: number;
  data: {
    id: string;
    kind: 'component_outcome' | 'award_decision';
    learner: string;
    name: string;
    result: string;
    recorded_by: string | null;
  }[];
  next_cursor: string | null;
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
  const { data } = await backendApi.get(`/tvet/${family}`, {
    params: { organization_id: organizationId, after_id: afterId, limit: 25 },
  });
  return data;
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
  const { data } = await backendApi.get('/tvet/competency-rule-publications', {
    params: { organization_id: organizationId, programme_id: programmeId, rule_key: ruleKey },
  });
  return (data as { data: RulePublication[] }).data;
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

export interface RuleChoices {
  programmes: { id: string; name: string }[];
  certification_rule_versions: { id: string; version_no: number; source: string }[];
}

export interface InvalidationChoices {
  learners: { id: string; label: string }[];
  outcomes: {
    id: string;
    rule_version_id: string;
    component_key: string;
    value: string;
    recorded_at: string;
  }[];
}

export async function readRuleChoices(
  organizationId: string,
  programmeId: string,
): Promise<RuleChoices> {
  const { data } = await backendApi.get('/tvet/competency-rule-choices', {
    params: { organization_id: organizationId, programme_id: programmeId || undefined },
  });
  return data;
}

export async function readInvalidationChoices(
  organizationId: string,
  search: string,
  studentId: string,
): Promise<InvalidationChoices> {
  const { data } = await backendApi.get('/tvet/outcome-invalidation-choices', {
    params: {
      organization_id: organizationId,
      search: search || undefined,
      student_id: studentId || undefined,
    },
  });
  return data;
}

export async function readVoidedResults(
  requestId: string,
  organizationId: string,
  afterId?: string,
): Promise<VoidedResults> {
  const { data } = await backendApi.get(
    `/tvet/outcome-invalidation-requests/${encodeURIComponent(requestId)}/voided-results`,
    { params: { organization_id: organizationId, after_id: afterId, limit: 25 } },
  );
  return data;
}
