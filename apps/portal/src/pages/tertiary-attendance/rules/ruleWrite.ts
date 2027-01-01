/**
 * The writes of both screens, with one intent id for one content: a factor
 * step-up, a lost answer, a refusal and an edit that is undone all keep it.
 * Only a confirmed success retires it. The content names the school, so another
 * school never shares an id.
 */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/backend-api';

const WRITES = {
  draftProgramme: API_OPERATIONS.TertiaryRuleLifecycleController_draftProgrammeRule,
  draftEngagement: API_OPERATIONS.TertiaryRuleLifecycleController_draftEngagementRule,
  publish: API_OPERATIONS.TertiaryRuleLifecycleController_publish,
};

export type RuleWriteKey = keyof typeof WRITES;

export function ruleWriter() {
  const intents = new Map<string, string>();
  return async (key: RuleWriteKey, body: object, draftId = ''): Promise<void> => {
    const content = JSON.stringify([key, draftId, body]);
    const intentId = intents.get(content) ?? crypto.randomUUID();
    intents.set(content, intentId);
    const url = WRITES[key].path
      .replace('/api/v1', '')
      .replace('{draftId}', encodeURIComponent(draftId));
    await backendApi.request({
      method: WRITES[key].method,
      url,
      data: { ...body, intent_id: intentId },
      headers: { 'Idempotency-Key': intentId },
    });
    intents.delete(content);
  };
}
