/** Feature 06 FR-014: a guardian's own diet-limit declarations. Online only. */
import { backendApi } from './backendApi';
import { intentHeaders, readCustodyPage, type CustodyIntent } from '@/components/boarding/custody/custody-request';

export interface DietLimit {
  id: string;
  learner_id: string;
  diet_limit: string;
  declared_at: string;
  withdrawn_at: string | null;
  declared_by_me: boolean;
}

export interface DietLimitPage {
  items: DietLimit[];
  next_cursor: string | null;
}

export async function fetchDietLearners(after?: string) {
  const response = await backendApi.get('/boarding/diet-limits/learners', {
    params: { limit: 25, ...(after ? { after } : {}) },
  });
  return readCustodyPage<{ id: string; name: string }>(response);
}

export async function fetchDietLimits(learnerId: string, after?: string): Promise<DietLimitPage> {
  const { data } = await backendApi.get<DietLimitPage>('/boarding/diet-limits', {
    params: { learner_id: learnerId, limit: 100, ...(after ? { after } : {}) },
  });
  // A body that is not a page is a failed read, never "no limits" (INV-TRUTH-001).
  if (!Array.isArray(data?.items)) throw new Error('Diet limits could not be read');
  return data;
}

export async function declareDietLimit(learnerId: string, text: string, intent: CustodyIntent): Promise<void> {
  await backendApi.post(
    '/boarding/diet-limits',
    { intent_id: intent.intentId, learner_id: learnerId, diet_limit: text },
    intentHeaders(intent),
  );
}

export async function withdrawDietLimit(id: string, intent: CustodyIntent): Promise<void> {
  await backendApi.post(
    `/boarding/diet-limits/${encodeURIComponent(id)}/withdraw`,
    { intent_id: intent.intentId },
    intentHeaders(intent),
  );
}
