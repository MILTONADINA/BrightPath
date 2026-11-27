import { requestPasswordRecovery } from "@/lib/auth/password-recovery-request";
import {
  INVALID_EMAIL_COPY,
  isValidEmailFormat,
  passwordResetOutcome,
  type PreAuthCopy,
} from "@/lib/auth/pre-auth-copy";
import { EMAIL_SHAPE, UX_FORM_COPY } from "@/components/ux/ux-form-errors";

import type { useToast } from "@/hooks/useToast";

type ToastFn = ReturnType<typeof useToast>["toast"];

export interface PasswordResetControls {
  toast: ToastFn;
  setShowPasswordReset: (open: boolean) => void;
  setResetEmail: (value: string) => void;
  setIsResettingPassword: (busy: boolean) => void;
}

/**
 * Auth page password-reset submission (extracted to keep Auth.tsx under the
 * portal god-file cap). FR-011 / FR-003: the request is the NestJS BFF ceremony
 * client (`POST /api/v1/auth/web-session/recovery/start`), never the legacy
 * recovery controller. FR-008: the same confirmation for known and unknown
 * accounts; only a local validation, network, throttling or
 * ceremony-unavailable outcome keeps the form open.
 */
export async function submitPasswordReset(
  resetEmail: string,
  controls: PasswordResetControls,
): Promise<void> {
  const { toast, setShowPasswordReset, setResetEmail, setIsResettingPassword } = controls;
  if (!resetEmail || !EMAIL_SHAPE.test(resetEmail.trim())) {
    setTimeout(() => toast({ title: "Check the address", description: UX_FORM_COPY.resetFormat, variant: "destructive" }), 0);
    return;
  }
  setIsResettingPassword(true);
  let outcome: { copy: PreAuthCopy; confirmed: boolean };
  try {
    if (!isValidEmailFormat(resetEmail.trim())) {
      setTimeout(() => { toast({ ...INVALID_EMAIL_COPY }); }, 0);
      return;
    }
    const result = await requestPasswordRecovery(resetEmail.trim());
    // The refusal message is a state sentence (throttled, degraded, disabled),
    // never a statement about the address: known and unknown look identical.
    outcome = result.ok
      ? passwordResetOutcome(null)
      : {
          copy: { title: "Reset link not sent", description: result.message, variant: "destructive" },
          confirmed: false,
        };
  } catch (error: unknown) {
    // generic: never echo provider or account detail
    outcome = passwordResetOutcome(error);
  } finally {
    setIsResettingPassword(false);
  }
  setTimeout(() => { toast({ ...outcome.copy }); }, 0);
  if (outcome.confirmed) {
    setShowPasswordReset(false);
    setResetEmail("");
  }
}
