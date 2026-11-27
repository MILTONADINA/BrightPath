import type { ReleaseActivationState } from "./releaseActivationApi";

type ChipColor = "default" | "primary" | "success" | "warning" | "error" | "info";

/** Text label plus colour: state is never conveyed by colour alone. */
export const RELEASE_STATE_PRESENTATION: Record<
  ReleaseActivationState,
  { label: string; color: ChipColor; description: string }
> = {
  DISABLED: { label: "Disabled", color: "default", description: "Admitted, not serving" },
  STAGED: { label: "Staged", color: "info", description: "Ready for release review" },
  ENABLED: { label: "Enabled", color: "success", description: "Serving its operations" },
  SUSPENDED: { label: "Suspended", color: "warning", description: "Paused; re-enable needs fresh checks" },
  REVOKED: { label: "Revoked", color: "error", description: "Terminal for this manifest version" },
  EXPIRED: { label: "Expired", color: "error", description: "Terminal for this manifest version" },
  SUPERSEDED: { label: "Superseded", color: "default", description: "Terminal; a newer version replaced it" },
};

export const RELEASE_TRANSITION_VERB: Record<ReleaseActivationState, string> = {
  DISABLED: "Disable",
  STAGED: "Stage",
  ENABLED: "Enable",
  SUSPENDED: "Suspend",
  REVOKED: "Revoke",
  EXPIRED: "Mark expired",
  SUPERSEDED: "Mark superseded",
};

/** Terminal moves cannot be undone for this manifest version. */
export function isIrreversibleTransition(to: ReleaseActivationState): boolean {
  return to === "REVOKED" || to === "EXPIRED" || to === "SUPERSEDED";
}

const ERROR_COPY: Record<string, string> = {
  "OPERATION.NOT_PERMITTED": "You do not hold the release-authority capability.",
  "RELEASE.ACTIVATION.FORBIDDEN_EDGE": "That move is not allowed from the current state. Nothing changed.",
  "RELEASE.ACTIVATION.STATE_CONFLICT": "Someone else changed this activation. Refresh and try again. Nothing changed.",
  "RELEASE.ACTIVATION.NOT_READY": "Not every enabled requirement and the artifact are release-ready.",
  "RELEASE.ACTIVATION.AUTHORITY_INVALID": "The signed release authority could not be verified. Nothing changed.",
  "RELEASE.ACTIVATION.ROLLBACK_DENIED": "Staging an older version needs signed anti-rollback authorization.",
  "RELEASE.ACTIVATION.REVALIDATION_FAILED": "Re-enabling needs fresh dependency, authority, configuration, compatibility and health checks.",
  "RELEASE.ACTIVATION.INTENT_CONFLICT": "This request was already used for a different change. Start again.",
};

export function releaseErrorMessage(code: string | null): string {
  return (code && ERROR_COPY[code]) || "The transition failed. The last committed state is unchanged.";
}
