/**
 * Feature 42 FR-009 / FR-010 / US-42.4: step-up hook (BFF mode). The provider
 * lives in StepUpProvider.tsx; it is re-exported here so existing imports of
 * it from this module keep working.
 */
import { useContext } from "react";
import { StepUpContext, type StepUpContextValue } from "./stepUpContext";

export { StepUpProvider } from "./StepUpProvider";

export function useStepUp(): StepUpContextValue {
  return useContext(StepUpContext);
}
