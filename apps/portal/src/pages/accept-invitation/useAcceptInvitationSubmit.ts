import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { getRedeemableInvitationEmail } from "@/lib/invitations/invitationEmail";
// The BFF ceremony DTOs take intent_id as a bare UUID v4 (@IsUUID('4')), never the prefixed web-session id.
import { newIntentId } from "@/lib/web-session/bff-session-http";
import {
  completeSetupAndAcceptInvitation,
  InvitationFlowError,
  readSetupLinkFragment,
  signInAndAcceptInvitation,
  validatePasswordForm,
  type ValidationErrors,
} from "../acceptInvitationHelpers";
import {
  GENERIC_ACCEPT_FAILURE_MESSAGE,
  GENERIC_INVALID_INVITATION_MESSAGE,
  INVITATION_EMAIL_MISMATCH_MESSAGE,
  emailMatchesMask,
  resolveRedirectForRole,
} from "../acceptInvitationViews.helpers";
import {
  InvitationAcceptFailure,
  useAcceptInvitationToken,
  type InvitationPreview,
} from "./acceptInvitationApi";
import type { AcceptInvitationFormValues } from "./AcceptInvitationForm";
import {
  DOMAIN_ONBOARDING_REQUIRED,
  normalizeCustomInvitationRole,
} from "./invitationRole";

async function logAcceptError(context: string, error: unknown): Promise<void> {
  const { prodConsole } = await import("@/lib/production-logger");
  // Only the error name/message: never the token, the typed address or a body.
  const name = error instanceof Error ? error.name : "unknown";
  prodConsole.error(context, name);
}

/**
 * Accept ceremony for a valid pending invitation (feature 96, O-96-3): the
 * token is posted in the body; a refused acceptance shows the server's single
 * generic message (no revoked/expired/identity hint).
 */
export function useAcceptInvitationSubmit(
  token: string | null,
  preview: InvitationPreview | undefined,
  onNavigate: (path: string) => void,
) {
  const { mutateAsync: acceptInvitation } = useAcceptInvitationToken();
  // Feature 05 FR-003: an initial-password setup artifact may ride in the same
  // fragment (`#t=...&purpose=setup&token=...`); read once before any strip.
  const [setupToken] = useState<string | null>(() =>
    typeof window === "undefined" ? null : readSetupLinkFragment(window.location.hash),
  );
  // One intent per page visit: a lost setup response is retried idempotently.
  const [intentId] = useState(newIntentId);
  const [values, setValues] = useState<AcceptInvitationFormValues>({
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const setField = (field: keyof AcceptInvitationFormValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (validationErrors[field]) {
      setValidationErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const fail = (message: string) => {
    setError(message);
    setSubmitting(false);
  };

  const submit = async () => {
    setError(null);
    setValidationErrors({});
    if (!token || !preview?.valid) {
      setError(GENERIC_INVALID_INVITATION_MESSAGE);
      return;
    }

    const errors: ValidationErrors = {
      ...(validatePasswordForm(values.password, values.confirmPassword, !!setupToken) ?? {}),
    };
    const email = getRedeemableInvitationEmail(values.email)?.toLowerCase() ?? null;
    if (!email || !emailMatchesMask(email, preview.maskedEmail)) {
      errors.email = INVITATION_EMAIL_MISMATCH_MESSAGE;
    }
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      return;
    }
    if (!email) return;
    if (!normalizeCustomInvitationRole(preview.role)) {
      setError(DOMAIN_ONBOARDING_REQUIRED);
      return;
    }

    setSubmitting(true);
    try {
      // Feature 05 FR-002/FR-003/FR-011 (ADR-005): no browser provider Auth.
      // Setup-link holders set the initial password through NestJS; everyone
      // then opens the BFF session and the backend redeems the fragment token.
      const base = {
        email,
        password: values.password,
        invitationToken: token,
        accept: async (t: string) => {
          await acceptInvitation(t);
        },
      };
      try {
        if (setupToken) {
          await completeSetupAndAcceptInvitation({ ...base, setupToken, intentId });
        } else {
          await signInAndAcceptInvitation(base);
        }
      } catch (flowError: unknown) {
        await logAcceptError("Invitation acceptance failed:", flowError);
        fail(
          flowError instanceof InvitationFlowError
            ? flowError.message
            : flowError instanceof InvitationAcceptFailure
              ? flowError.message
              : GENERIC_ACCEPT_FAILURE_MESSAGE,
        );
        return;
      }

      toast.success("Invitation accepted");
      const redirectPath = resolveRedirectForRole(preview.role);
      setTimeout(() => onNavigate(redirectPath), 1000);
    } catch (err: unknown) {
      await logAcceptError("Unexpected error during invitation acceptance:", err);
      fail(err instanceof Error && err.message ? err.message : GENERIC_ACCEPT_FAILURE_MESSAGE);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit();
  };

  return { values, setField, validationErrors, error, submitting, handleSubmit };
}
