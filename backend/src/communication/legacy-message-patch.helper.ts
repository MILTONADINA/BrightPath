import { sanitizeStoredRichContent } from '../common/rich-content-allowlist.helper';

/**
 * features/feature-09 FR-025. The legacy `messages` edit (PATCH
 * /communication/messages/:id) stores its body only in the allowlisted,
 * versioned sanitizer form, like the create path. An absent or empty field is
 * left unchanged.
 */
export function legacyMessagePatch(
  data: Partial<{ subject: string; body: string }>,
): { subject?: string; body?: string } {
  return {
    ...(data.subject && { subject: data.subject }),
    ...(data.body && { body: sanitizeStoredRichContent(data.body) }),
  };
}
