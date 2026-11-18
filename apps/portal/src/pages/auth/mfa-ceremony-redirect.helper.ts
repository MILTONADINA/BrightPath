/**
 * Feature 42 FR-001 / FR-010: send the BFF sign-in page to the NestJS MFA
 * ceremony (/auth/mfa) when the live principal must enrol (two TOTP factors
 * at first sign-in) or complete the challenge. BFF mode only: the legacy and
 * unavailable modes never navigate here. The signal is the in-memory
 * MFA_REQUIRED flag (lib/web-session/mfa-requirement.ts), never a role label.
 */
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import type { PortalSessionMode } from "@/lib/web-session/session-mode";
import { MFA_CEREMONY_PATH, useMfaRequired } from "@/lib/web-session/mfa-requirement";

export function useMfaCeremonyRedirect(mode: PortalSessionMode): void {
  const required = useMfaRequired();
  const navigate = useNavigate();
  useEffect(() => {
    if (mode === "bff" && required) void navigate(MFA_CEREMONY_PATH, { replace: true });
  }, [mode, required, navigate]);
}
