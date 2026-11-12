/**
 * Sanitizer for retained direct-message history (features/feature-09 FR-006,
 * FR-025, BP-COMMS-MESSAGE-LIFECYCLE-001). Superseded message content is stored
 * only in its allowlisted form, so hostile markup in an edited or retracted
 * message cannot be replayed from the history view. The rules live in
 * common/rich-content-allowlist.helper.ts; each stored version records the rule
 * set that produced it.
 */
import {
  RICH_CONTENT_SANITIZER_VERSION,
  sanitizeRichContent,
} from '../common/rich-content-allowlist.helper';

export const CONVERSATION_MESSAGE_SANITIZER_VERSION =
  RICH_CONTENT_SANITIZER_VERSION;

/** Stores message content in its in-app form: allowlisted tags only. */
export function sanitizeMessageForHistory(content: string): string {
  return sanitizeRichContent(content, 'in_app');
}
