/**
 * features/feature-09 FR-012. Plain-language messages for the preference
 * backend codes (comm-preference-rules.helper.ts); everything else falls back
 * to the shared communication messages. Screens discriminate by code only.
 */

import { errorCode } from '@/lib/api/comm-safety';
import { plainErrorMessage, saveErrorMessage } from '@/components/communication-safety/errorMessages';

const MESSAGES: Record<string, string> = {
  COMM_PREFERENCE_NOT_OWN: 'You can only view or change your own contact preferences.',
  COMM_PREFERENCE_INTENT_REUSED:
    'This change was already used for a different choice. Please make the change again.',
  COMM_PREFERENCE_VERSION_CONFLICT:
    'Someone changed this preference at the same time. Refresh and try again.',
  COMM_PREFERENCE_EFFECTIVE_IN_PAST: 'The start time cannot be in the past.',
};

/** Codes after which a resubmission must use a fresh intent id. */
export const PREFERENCE_RENEW_CODES: ReadonlySet<string> = new Set([
  'COMM_PREFERENCE_INTENT_REUSED',
  'COMM_PREFERENCE_VERSION_CONFLICT',
]);

/** Codes the screen treats as "not yours to see or change" (denied state). */
export const PREFERENCE_DENIED_CODES: ReadonlySet<string> = new Set(['COMM_PREFERENCE_NOT_OWN']);

export function preferenceErrorMessage(error: unknown): string {
  const code = errorCode(error);
  if (code && MESSAGES[code]) return MESSAGES[code];
  return plainErrorMessage(error);
}

/** A failed preference SAVE: unconfirmed after no answer, a 408 or an uncoded 5xx (INV-VERIFY-191). */
export function preferenceSaveErrorMessage(error: unknown): string {
  const code = errorCode(error);
  if (code && MESSAGES[code]) return MESSAGES[code];
  return saveErrorMessage(error);
}
