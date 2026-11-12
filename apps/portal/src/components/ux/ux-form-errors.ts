/**
 * Feature 40 FR-009 / FR-011 / FR-016: form-error presentation for real portal
 * screens. Presentation only; the backend envelope stays authoritative.
 *
 * - Entered values are never touched: helpers return an errors map only.
 * - Pre-authentication copy is ONE neutral sentence for every failure, so the
 *   screen never reveals whether an account exists (BP-UX-ERROR-RECOVERY-AC-001).
 * - Every string is blame-free (checked by `isBlameFree` in the row tests).
 *
 * The English copy lives here (not in lib/ux/ux-copy.ts) because this group
 * owns components/ux only; the integrator may fold it into UX_COPY.
 */
import { applyFieldErrors, recoveryActions, type UxErrorEnvelope } from '@/lib/ux/ux-contracts';
import { toUxErrorEnvelope } from '@/lib/ux/ux-effect-confirmation';

/** Mirrors backend UX_NEXT_ACTION_COPY_EN (backend/src/common/errors/error-user-keys.ts). */
export const UX_NEXT_ACTION_COPY: Readonly<Record<string, string>> = Object.freeze({
  CORRECT_FIELDS:
    'Some details need another look. The highlighted fields say what to change; everything else you entered is kept.',
  SIGN_IN_AGAIN: 'Please sign in again to continue.',
  COMPLETE_MFA: 'Confirm it is you with your second sign-in step to continue.',
  REQUEST_ACCESS: 'This needs a permission your account does not have yet. Ask your school administrator for access.',
  CHECK_STATUS: 'We are still confirming the result. Check the status before trying again.',
  REVIEW_AND_CONFIRM_AGAIN: 'Something changed since you confirmed. Review the details and confirm again.',
  RELOAD_AND_REVIEW: 'This record has changed or moved. Reload it and review before you continue.',
  WAIT_AND_RETRY: 'This is taking longer than usual. Wait a moment and try again.',
  CONTACT_ADMINISTRATOR: 'This needs your school administrator. Contact them with the reference shown.',
  NONE: 'No action is needed.',
});

export const UX_FORM_COPY = {
  /** The single pre-auth failure sentence (login, MFA-less sign-in, invitation sign-up). */
  preAuthFailure:
    'We could not sign you in with those details. Check them and try again, or reset your password.',
  /** Shown after every reset request, whether or not an account matches. */
  resetRequested:
    'If an account uses that address, a reset link is on its way. Check your inbox and spam folder.',
  resetFormat: 'Enter an email address in the form name@example.org.',
  invitationFailure:
    'We could not finish setting up this account. Your entries are kept. Try again, or ask your school administrator for a new invitation link.',
  callbackFailure: 'We could not finish signing you in. Go back to the sign-in page and try again.',
  notSaved: 'Not saved. Your entries are still here.',
  genericNextStep: 'Something went wrong on our side. Your entries are kept; try again in a moment.',
  requiredLegend: 'Fields marked (required) must be filled in.',
  oneNamePartRequired: 'Enter at least one name. A single name is fine.',
  fieldCode: {
    'VALIDATION.FIELD_REQUIRED': 'This needs a value.',
    'VALIDATION.FIELD_INVALID': 'This does not match the expected format yet.',
    isEmail: 'Enter an email address in the form name@example.org.',
    isNotEmpty: 'This needs a value.',
    maxLength: 'This is longer than allowed. Shorten it a little.',
    minLength: 'This is shorter than needed. Add a little more.',
  } as Readonly<Record<string, string>>,
  fieldFallback: 'Check this value.',
} as const;

export function fieldMessage(code: string): string {
  return UX_FORM_COPY.fieldCode[code] ?? UX_FORM_COPY.fieldFallback;
}

export function nextActionMessage(envelope: UxErrorEnvelope | null): string {
  if (!envelope) return UX_FORM_COPY.genericNextStep;
  if (envelope.next_action && UX_NEXT_ACTION_COPY[envelope.next_action]) return UX_NEXT_ACTION_COPY[envelope.next_action];
  if (recoveryActions(envelope)[0] === 'CORRECT_FIELDS') return UX_NEXT_ACTION_COPY.CORRECT_FIELDS;
  return UX_FORM_COPY.genericNextStep;
}

export interface UxFormErrorView {
  envelope: UxErrorEnvelope | null;
  /** Field name -> plain message, only for fields the form renders. */
  fieldErrors: Record<string, string>;
  /** Server-named fields the form does not render (shown in the summary). */
  otherFields: string[];
  /** One plain sentence naming the next action. */
  summary: string;
}

/** `student.first_name` / `items[0].first_name` -> `first_name`. */
function leaf(path: string): string {
  const parts = path.split(/[.[\]]+/).filter(Boolean);
  return parts[parts.length - 1] ?? path;
}

/**
 * Map a rejected request onto the named form fields. `knownFields` are the
 * field names the form renders; `aliases` maps server paths to form names.
 */
export function describeFormError(
  error: unknown,
  knownFields: readonly string[],
  aliases: Readonly<Record<string, string>> = {},
): UxFormErrorView {
  const envelope = toUxErrorEnvelope(error);
  const fieldErrors: Record<string, string> = {};
  const otherFields: string[] = [];
  if (envelope) {
    const { errors } = applyFieldErrors({}, envelope);
    for (const [path, code] of Object.entries(errors)) {
      const name = aliases[path] ?? (knownFields.includes(path) ? path : aliases[leaf(path)] ?? leaf(path));
      if (knownFields.includes(name)) fieldErrors[name] = fieldMessage(code);
      else otherFields.push(path);
    }
  }
  return { envelope, fieldErrors, otherFields, summary: nextActionMessage(envelope) };
}

/** Pre-auth: whatever went wrong, the copy is the same neutral sentence. */
export function preAuthFailureMessage(_error?: unknown): string {
  return UX_FORM_COPY.preAuthFailure;
}

/** Pre-auth field errors keep only format problems; never account state. */
export function preAuthFieldErrors(error: unknown, knownFields: readonly string[]): Record<string, string> {
  const view = describeFormError(error, knownFields);
  const out: Record<string, string> = {};
  for (const [name, msg] of Object.entries(view.fieldErrors)) {
    if (msg !== UX_FORM_COPY.fieldFallback) out[name] = msg;
  }
  return out;
}

export const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
