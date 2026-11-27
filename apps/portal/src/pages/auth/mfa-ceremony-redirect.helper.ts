/**
 * Feature 42 FR-001 / FR-010: send the BFF sign-in page to the NestJS MFA
 * ceremony (/auth/mfa) when the live principal must enrol (two TOTP factors
 * at first sign-in) or complete the challenge. BFF mode only: the legacy and
 * unavailable modes never navigate here. The signal is the in-memory
 * MFA_REQUIRED flag (lib/web-session/mfa-requirement.ts), never a role label.
 *
 * While the sign-in page's own two-step step is open (`stepOpen`) it does not
 * navigate: the aal1 profile/roles reads answer MFA_REQUIRED right after the
 * login, and moving to /auth/mfa then remounted the step and dropped a code
 * the user was typing. The page clears the flag once its step elevated and the
 * live reads succeeded (clearMfaRequired, re-exported for it).
 */
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import type { PortalSessionMode } from "@/lib/web-session/session-mode";
import { MFA_CEREMONY_PATH, useMfaRequired } from "@/lib/web-session/mfa-requirement";

export { clearMfaRequired } from "@/lib/web-session/mfa-requirement";

export function useMfaCeremonyRedirect(mode: PortalSessionMode, stepOpen = false): void {
  const required = useMfaRequired();
  const navigate = useNavigate();
  useEffect(() => {
    if (mode === "bff" && required && !stepOpen) void navigate(MFA_CEREMONY_PATH, { replace: true });
  }, [mode, required, stepOpen, navigate]);
}
