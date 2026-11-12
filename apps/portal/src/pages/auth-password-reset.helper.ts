import { resetPasswordForEmail } from "@/lib/auth/authService";
import {
  INVALID_EMAIL_COPY,
  isValidEmailFormat,
  passwordResetOutcome,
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
 * portal god-file cap). FR-011 / FR-003: NestJS-mediated, identity-opaque
 * recovery request. FR-008: the same confirmation for known and unknown
 * accounts; only a network or throttling failure keeps the form open.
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
  let outcome: ReturnType<typeof passwordResetOutcome>;
  try {
    if (!isValidEmailFormat(resetEmail)) {
      setTimeout(() => { toast({ ...INVALID_EMAIL_COPY }); }, 0);
      return;
    }
    await resetPasswordForEmail(resetEmail.trim());
    outcome = passwordResetOutcome(null);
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
