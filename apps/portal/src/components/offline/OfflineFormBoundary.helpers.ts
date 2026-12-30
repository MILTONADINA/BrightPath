import { createContext, useContext } from "react";

interface BoundaryContextValue {
  readonly online: boolean;
  readonly workflowId: string;
}

export const OfflineFormBoundaryContext = createContext<BoundaryContextValue | null>(null);

/** Boundary state for GuardedSubmitButton; null outside a boundary. */
export function useOfflineFormBoundary(): BoundaryContextValue | null {
  return useContext(OfflineFormBoundaryContext);
}
