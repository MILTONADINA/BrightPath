/**
 * Confidential boarding welfare support events (US-06.9, FR-009,
 * BP-BOARDING-WELFARE-001).
 *
 * Restricted: the server decides access with the WELFARE_WRITE / WELFARE_READ
 * capability for the learner, and every read writes a welfare-read audit fact.
 * Nothing here logs, toasts or reports welfare content; callers must not
 * either. Recording support grants no disciplinary or clinical authority, and
 * lawful escalation is a separate operation that this module does not offer.
 */

import { backendApi } from '../backendApi';
import {
  boundedLimit,
  intentConfig,
  toBoardingPage,
  unwrapData,
  type BoardingPage,
  type MutationIntent,
} from './intent';

/** Closed support categories (WELFARE_EVENT_CATEGORIES in the backend DTO). */
export const WELFARE_EVENT_CATEGORIES = [
  'WELFARE_SUPPORT',
  'COUNSELLING_SUPPORT',
  'HEALTH_SUPPORT',
] as const;

export type WelfareEventCategory = (typeof WELFARE_EVENT_CATEGORIES)[number];

export const WELFARE_CATEGORY_LABELS: Record<WelfareEventCategory, string> = {
  WELFARE_SUPPORT: 'Welfare support',
  COUNSELLING_SUPPORT: 'Counselling support',
  HEALTH_SUPPORT: 'Health support',
};

export interface WelfareEventRow {
  id: string;
  category: string;
  detail: string;
  recorded_by: string | null;
  created_at: string;
}

/** RecordWelfareEventDto, exactly (whitelist validation rejects anything else). */
export interface RecordWelfareEventInput {
  learner_id: string;
  category: WelfareEventCategory;
  detail: string;
}

export async function recordWelfareEvent(
  input: RecordWelfareEventInput,
  intent: MutationIntent,
): Promise<WelfareEventRow> {
  const body = {
    intent_id: intent.intentId,
    learner_id: input.learner_id,
    category: input.category,
    detail: input.detail,
  };
  const { data } = await backendApi.post('/boarding/welfare-events', body, intentConfig(intent));
  return unwrapData<WelfareEventRow>(data);
}

export interface WelfareEventListParams {
  learnerId: string;
  after?: string;
  limit?: number;
}

/** GET /boarding/welfare-events?learner_id= (keyset, at most 100; each read is audited). */
export async function listWelfareEvents(
  params: WelfareEventListParams,
): Promise<BoardingPage<WelfareEventRow>> {
  const query: Record<string, string | number> = {
    learner_id: params.learnerId,
    limit: boundedLimit(params.limit),
  };
  if (params.after) query.after = params.after;
  const { data } = await backendApi.get('/boarding/welfare-events', { params: query });
  return toBoardingPage<WelfareEventRow>(data);
}
