/**
 * Feature 42 FR-009 / FR-010 / US-42.4: step-up provider (BFF mode).
 *
 * StepUpProvider registers the step-up handler used by withStepUp
 * (lib/web-session/step-up-broker.ts). When a backend response carries code
 * AUTH.ELEVATION.REQUIRED it opens StepUpDialog for the requested purpose; the
 * original request is retried only after the server granted elevation for
 * that same purpose. Cancelling resolves false and the original error stands.
 * In unavailable mode the provider renders its children only and registers nothing.
 *
 * Active factor references are fetched from the cookie-session MFA API.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { BffElevationBinding, BffElevationPurpose } from "@/lib/web-session/bff-elevation";
import { isBffSessionMode } from "@/lib/web-session/session-mode";
import { registerStepUpHandler, withStepUp } from "@/lib/web-session/step-up-broker";
import { webSessionMfa } from "@/lib/api/auth/web-session";
import { StepUpDialog, type StepUpFactor } from "./StepUpDialog";
import { StepUpContext, passThrough, type StepUpContextValue } from "./stepUpContext";

interface Pending {
  purpose: BffElevationPurpose;
  binding?: BffElevationBinding;
  resolve: (granted: boolean) => void;
}

interface ProviderProps {
  children: ReactNode;
  factors?: readonly StepUpFactor[];
}

const NO_FACTORS: readonly StepUpFactor[] = [];

export function StepUpProvider({ children, factors }: ProviderProps) {
  const bff = isBffSessionMode();
  const [pending, setPending] = useState<Pending | null>(null);
  const [loadedFactors, setLoadedFactors] = useState<readonly StepUpFactor[]>(NO_FACTORS);
  const pendingRef = useRef<Pending | null>(null);

  useEffect(() => {
    if (!bff || !pending || factors) return;
    let current = true;
    setLoadedFactors(NO_FACTORS);
    void webSessionMfa.factors().then((items) => {
      if (current) setLoadedFactors(items.filter((item) => item.verified).map((item, index) => ({
        ref: item.factor_id, label: `Authenticator ${index + 1}`,
      })));
    }).catch(() => { if (current) setLoadedFactors(NO_FACTORS); });
    return () => { current = false; };
  }, [bff, pending, factors]);

  const finish = useCallback((granted: boolean) => {
    const current = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    setLoadedFactors(NO_FACTORS);
    current?.resolve(granted);
  }, []);

  const requestStepUp = useCallback(
    (purpose: BffElevationPurpose, binding?: BffElevationBinding) =>
      new Promise<boolean>((resolve) => {
        // Only one dialog at a time: a superseded request is not granted.
        pendingRef.current?.resolve(false);
        const next = { purpose, binding, resolve };
        pendingRef.current = next;
        setPending(next);
      }),
    [],
  );

  useEffect(() => {
    if (!bff) return undefined;
    const unregister = registerStepUpHandler(requestStepUp);
    return () => {
      unregister();
      pendingRef.current?.resolve(false);
      pendingRef.current = null;
    };
  }, [bff, requestStepUp]);

  const value = useMemo<StepUpContextValue>(
    () => (bff ? { runWithStepUp: (purpose, run, binding) => withStepUp(purpose, run, binding), requestStepUp } : passThrough),
    [bff, requestStepUp],
  );

  if (!bff) return <>{children}</>;
  return (
    <StepUpContext.Provider value={value}>
      {children}
      {pending && (
        <StepUpDialog
          open
          purpose={pending.purpose}
          binding={pending.binding}
          factors={factors ?? loadedFactors}
          onClose={() => finish(false)}
          onElevated={() => finish(true)}
        />
      )}
    </StepUpContext.Provider>
  );
}
