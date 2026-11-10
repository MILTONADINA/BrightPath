import { v5 as uuidv5 } from 'uuid';

/**
 * FR-010 (feature-22): namespace for the per-item withdrawal intent ids. The
 * constant is part of the enrolment module contract: changing it would change
 * every derived item id, so it is fixed here and never regenerated.
 */
export const WITHDRAW_ITEM_INTENT_NAMESPACE =
  '3b1f6c2e-8d4a-4f7b-9c1e-5a2d7e9f0b13';

/**
 * The stable intent id of one learner's withdrawal inside a batch. It is a
 * UUID v5 over the batch intent id and the enrolment id, so a replay of the
 * same batch names every item with the same id and each item keeps its own
 * audit identity (FR-010: independent per-item outcome).
 */
export function withdrawItemIntentId(
  batchIntentId: string,
  enrollmentId: string,
): string {
  return uuidv5(
    `${batchIntentId.toLowerCase()}:${enrollmentId.toLowerCase()}`,
    WITHDRAW_ITEM_INTENT_NAMESPACE,
  );
}
