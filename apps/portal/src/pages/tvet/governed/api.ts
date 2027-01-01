/**
 * Same-origin BFF calls for the governed vocational records (feature 91 FR-022).
 * Paths come from the generated API_OPERATIONS.
 */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { unwrapEnvelope } from '@/lib/api/academic-versions';
import { backendApi } from '@/lib/backend-api';

export interface Operations {
  list: { method: string; path: string };
  submit: { method: string; path: string };
  review: { method: string; path: string };
}

export const QUALIFICATION_OPERATIONS: Operations = {
  list: API_OPERATIONS.TvetAssessorQualificationController_list,
  submit: API_OPERATIONS.TvetAssessorQualificationController_submit,
  review: API_OPERATIONS.TvetAssessorQualificationController_review,
};

export const RULE_OPERATIONS: Operations = {
  list: API_OPERATIONS.TvetRuleRequestController_list,
  submit: API_OPERATIONS.TvetRuleRequestController_submit,
  review: API_OPERATIONS.TvetRuleRequestController_review,
};

export const INVALIDATION_OPERATIONS: Operations = {
  list: API_OPERATIONS.TvetInvalidationRequestController_list,
  submit: API_OPERATIONS.TvetInvalidationRequestController_submit,
  review: API_OPERATIONS.TvetInvalidationRequestController_review,
};

export interface GovernedRequest {
  id: string;
  author_id: string;
  payload: Record<string, unknown>;
  decision: string | null;
  review_reason?: string | null;
}

export interface RequestPage {
  data: GovernedRequest[];
  next_cursor: string | null;
}

const url = (path: string) => path.replace('/api/v1', '');

export async function listRequests(
  operations: Operations,
  schoolId: string,
  own: boolean,
  afterId?: string
): Promise<RequestPage> {
  const { data } = await backendApi.request({
    method: operations.list.method,
    url: url(operations.list.path),
    params: {
      organization_id: schoolId,
      limit: 25,
      own: own ? 'true' : undefined,
      after_id: afterId,
    },
  });
  return unwrapEnvelope<RequestPage>(data);
}

export async function sendRequest(
  operations: Operations,
  intentId: string,
  body: object
): Promise<void> {
  await backendApi.request({
    method: operations.submit.method,
    url: url(operations.submit.path),
    data: { ...body, intent_id: intentId },
    headers: { 'Idempotency-Key': intentId },
  });
}

export async function sendReview(
  operations: Operations,
  requestId: string,
  intentId: string,
  body: object
): Promise<void> {
  await backendApi.request({
    method: operations.review.method,
    url: url(operations.review.path).replace('{requestId}', encodeURIComponent(requestId)),
    data: { ...body, intent_id: intentId },
    headers: { 'Idempotency-Key': intentId },
  });
}
