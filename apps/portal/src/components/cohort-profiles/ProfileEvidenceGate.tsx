/**
 * Offline / loading / error / denied gate for the feature-08 settings pages.
 * Reuses the platform cohort-profile state components so every surface says
 * the same words. Offline renders only the online-only notice: nothing is
 * cached or shown from a previous visit (spec: Security, Privacy & Offline).
 */
import type { ReactNode } from "react";
import {
  CohortError,
  CohortLoading,
  OnlineOnlyNotice,
} from "@/pages/platform/cohort-profiles/CohortProfileStates";
import type { ProfileEvidenceCells } from "@/hooks/cohort-profiles/useProfileEvidenceCells";

export function ProfileEvidenceGate({
  evidence,
  loadingLabel,
  children,
}: {
  evidence: Pick<ProfileEvidenceCells, "state" | "errorKind" | "refetch">;
  loadingLabel: string;
  children: ReactNode;
}) {
  switch (evidence.state) {
    case "offline":
      return <OnlineOnlyNotice offline />;
    case "loading":
      return <CohortLoading label={loadingLabel} />;
    case "error":
      return <CohortError kind={evidence.errorKind ?? "error"} onRetry={evidence.refetch} />;
    default:
      return <>{children}</>;
  }
}

/** Profile line shown above an evidence list. */
export function profileLine(
  profile: { profile_key: string; version: number } | null,
): string {
  return profile
    ? `Release profile ${profile.profile_key}, version ${profile.version}.`
    : "No active signed release profile: every item is not yet available.";
}

export { OnlineOnlyNotice };
