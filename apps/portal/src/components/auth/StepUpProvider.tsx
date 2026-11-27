/**
 * StepUpProvider (feature 82, FR-007 / US-82.3)
 *
 * Subscribes to the typed step-up signal emitted by the business transport
 * when NestJS answers 403 AUTH.REAUTH.REQUIRED or AUTH.MFA.REQUIRED, and opens
 * the "Confirm it is you" dialog.
 *
 * - The confirmation is provider-backed only: password re-authentication
 *   recorded server-side through POST /auth/identity/:userId/reauth
 *   (lib/auth/reauth.ts), or the provider MFA ceremony page.
 * - A local biometric/device unlock is never offered and never satisfies the
 *   requirement; the server alone decides freshness for the exact session.
 * - Nothing is replayed: on success the dialog closes and tells the user to
 *   retry their action.
 *
 * Mounted once in the app shell (App.tsx), inside the router.
 */

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import Snackbar from "@mui/material/Snackbar";
import { ReauthDialog, type ReauthMethod } from "@/components/auth/ReauthDialog";
import {
  subscribeStepUpRequired,
  type StepUpRequiredEvent,
} from "@/lib/api/step-up-signal";

export const MFA_STEP_UP_PATH = "/security/mfa";

interface StepUpState {
  open: boolean;
  method: ReauthMethod;
  correlationId: string | null;
}

const CLOSED: StepUpState = { open: false, method: "password", correlationId: null };

function methodFor(event: StepUpRequiredEvent): ReauthMethod {
  return event.code === "AUTH.MFA.REQUIRED" ? "mfa" : "password";
}

/** Provider-backed password re-authentication; loaded lazily so the public
 *  launcher bundle never pulls the auth client. */
async function providerReauth(password: string): Promise<{ success: boolean; error?: string }> {
  const { performReauth } = await import("@/lib/auth/reauth");
  const result = await performReauth(password);
  if (result.success) return { success: true };
  // Never surface provider/internal messages verbatim beyond a fixed set.
  return {
    success: false,
    error:
      result.error === "Invalid password"
        ? "That password is not correct."
        : "We could not confirm it is you. Try again.",
  };
}

export interface StepUpProviderProps {
  children?: ReactNode;
  /** Injected for tests; defaults to provider-backed password re-auth. */
  reauth?: (password: string) => Promise<{ success: boolean; error?: string }>;
}

export function StepUpProvider({ children, reauth = providerReauth }: StepUpProviderProps) {
  const navigate = useNavigate();
  const [state, setState] = useState<StepUpState>(CLOSED);
  const [confirmedNotice, setConfirmedNotice] = useState(false);

  useEffect(
    () =>
      subscribeStepUpRequired((event) => {
        // A second requirement while open updates the method/reference but
        // never stacks dialogs. MFA outranks password if both arrive.
        setState((previous) => {
          const method = methodFor(event);
          return {
            open: true,
            method: previous.open && previous.method === "mfa" ? "mfa" : method,
            correlationId: event.correlationId ?? null,
          };
        });
      }),
    [],
  );

  const handleOpenChange = useCallback((open: boolean) => {
    if (!open) setState(CLOSED);
  }, []);

  const handleStartMfa = useCallback(() => {
    setState(CLOSED);
    void navigate(MFA_STEP_UP_PATH);
  }, [navigate]);

  const handleConfirmed = useCallback(() => {
    setConfirmedNotice(true);
  }, []);

  return (
    <>
      {children}
      <ReauthDialog
        open={state.open}
        method={state.method}
        correlationId={state.correlationId}
        onOpenChange={handleOpenChange}
        onReauth={reauth}
        onStartMfa={handleStartMfa}
        onConfirmed={handleConfirmed}
      />
      <Snackbar
        open={confirmedNotice}
        autoHideDuration={6000}
        onClose={() => setConfirmedNotice(false)}
        message="Confirmed. Please try your action again."
        slotProps={{ content: { role: "status", "aria-live": "polite" } }}
      />
    </>
  );
}

export default StepUpProvider;
