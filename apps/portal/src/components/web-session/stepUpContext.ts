import { createContext } from "react";
import type { BffElevationBinding, BffElevationPurpose } from "@/lib/web-session/bff-elevation";
import { withStepUp } from "@/lib/web-session/step-up-broker";

export interface StepUpContextValue {
  /** Run a backend call; on AUTH.ELEVATION.REQUIRED step up, then retry once. */
  runWithStepUp: <T>(purpose: BffElevationPurpose, run: () => Promise<T>, binding?: BffElevationBinding) => Promise<T>;
  /** Ask for elevation directly; resolves true only after the server granted it. */
  requestStepUp: (purpose: BffElevationPurpose, binding?: BffElevationBinding) => Promise<boolean>;
}

export const passThrough: StepUpContextValue = {
  runWithStepUp: (purpose, run, binding) => withStepUp(purpose, run, binding),
  requestStepUp: async () => false,
};

export const StepUpContext = createContext<StepUpContextValue>(passThrough);
