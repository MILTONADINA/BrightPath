/**
 * Same-origin BFF calls of the attendance rule and engagement definition
 * screens (feature 86, J148 and J149). Operations are named one by one so the
 * bundle keeps only these paths. The school sent is the acting school.
 */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/backend-api';
import { unwrapEnvelope } from '@/lib/api/academic-versions';

const OPERATIONS = {
  programmes: API_OPERATIONS.TertiaryRuleReadsController_programmes,
  versions: API_OPERATIONS.TertiaryRuleReadsController_versions,
  engagement: API_OPERATIONS.TertiaryRuleReadsController_engagement,
  draftProgramme: API_OPERATIONS.TertiaryRuleLifecycleController_draftProgrammeRule,
  draftEngagement: API_OPERATIONS.TertiaryRuleLifecycleController_draftEngagementRule,
  publish: API_OPERATIONS.TertiaryRuleLifecycleController_publish,
};

export interface Page<T> {
  data: T[];
  meta: { hasMore: boolean; nextCursor: string | null };
}

export interface RuleVersion {
  id: string;
  programme_id: string | null;
  version_no: number;
  status: 'DRAFT' | 'APPROVED' | 'RETIRED';
  rule: Record<string, unknown>;
  effective_from: string | null;
  effective_to: string | null;
  can_publish: boolean;
}

export interface Programme {
  id: string;
  name: string;
  code: string;
}

export interface Figure {
  id: string;
  cohort_key: string;
  cohort_size: number;
  published: boolean;
  indicator: Record<string, unknown> | null;
  interpretation: string | null;
}

export async function readRules<T>(
  key: 'programmes' | 'versions' | 'engagement',
  params: Record<string, string | number | undefined>
): Promise<T> {
  const url = OPERATIONS[key].path.replace('/api/v1', '');
  const { data } = await backendApi.request({ method: 'GET', url, params });
  return unwrapEnvelope<T>(data);
}

export async function writeRules(
  key: 'draftProgramme' | 'draftEngagement' | 'publish',
  body: Record<string, unknown>,
  intentId: string,
  draftId = ''
): Promise<void> {
  const url = OPERATIONS[key].path
    .replace('/api/v1', '')
    .replace('{draftId}', encodeURIComponent(draftId));
  await backendApi.request({
    method: 'POST',
    url,
    data: { ...body, intent_id: intentId },
    headers: { 'Idempotency-Key': intentId },
  });
}
