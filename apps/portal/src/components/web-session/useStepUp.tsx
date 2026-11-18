/**
 * Feature 42 FR-009 / FR-010 / US-42.4: step-up provider and hook (BFF mode).
 *
 * StepUpProvider registers the step-up handler used by withStepUp
 * (lib/web-session/step-up-broker.ts). When a backend response carries code
 * AUTH.ELEVATION.REQUIRED it opens StepUpDialog for the requested purpose; the
 * original request is retried only after the server granted elevation for
 * that same purpose. Cancelling resolves false and the original error stands.
 * In legacy mode the provider renders its children only and registers nothing.
 *
 * OPEN QUESTION (FR-010, s42): the spec's API table has no operation that
 * lists the principal's active factor references for the current session,
 * and BffSessionStatusDto carries none. Until one is specified the factor
 * list comes from the `factors` prop (default empty), and with no factor the
 * dialog shows the no-fallback and operator-assisted reset text and cannot
 * submit (deny by default; never an SMS or email fallback).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { BffElevationPurpose } from "@/lib/web-session/bff-elevation";
import { isBffSessionMode } from "@/lib/web-session/session-mode";
import { registerStepUpHandler, withStepUp } from "@/lib/web-session/step-up-broker";
import { StepUpDialog, type StepUpFactor } from "./StepUpDialog";

interface Pending {
  purpose: BffElevationPurpose;
  resolve: (granted: boolean) => void;
}

interface StepUpContextValue {
  /** Run a backend call; on AUTH.ELEVATION.REQUIRED step up, then retry once. */
  runWithStepUp: <T>(purpose: BffElevationPurpose, run: () => Promise<T>) => Promise<T>;
  /** Ask for elevation directly; resolves true only after the server granted it. */
  requestStepUp: (purpose: BffElevationPurpose) => Promise<boolean>;
}

const passThrough: StepUpContextValue = {
  runWithStepUp: (purpose, run) => withStepUp(purpose, run),
  requestStepUp: async () => false,
};

const StepUpContext = createContext<StepUpContextValue>(passThrough);

interface ProviderProps {
  children: ReactNode;
  factors?: readonly StepUpFactor[];
}

const NO_FACTORS: readonly StepUpFactor[] = [];

export function StepUpProvider({ children, factors = NO_FACTORS }: ProviderProps) {
  const bff = isBffSessionMode();
  const [pending, setPending] = useState<Pending | null>(null);
  const pendingRef = useRef<Pending | null>(null);

  const finish = useCallback((granted: boolean) => {
    const current = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    current?.resolve(granted);
  }, []);

  const requestStepUp = useCallback(
    (purpose: BffElevationPurpose) =>
      new Promise<boolean>((resolve) => {
        // Only one dialog at a time: a superseded request is not granted.
        pendingRef.current?.resolve(false);
        const next = { purpose, resolve };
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
    () => (bff ? { runWithStepUp: (purpose, run) => withStepUp(purpose, run), requestStepUp } : passThrough),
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
          factors={factors}
          onClose={() => finish(false)}
          onElevated={() => finish(true)}
        />
      )}
    </StepUpContext.Provider>
  );
}

export function useStepUp(): StepUpContextValue {
  return useContext(StepUpContext);
}
