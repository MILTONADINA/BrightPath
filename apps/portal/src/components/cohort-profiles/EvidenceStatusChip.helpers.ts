import type { ProfileCellStatus } from "@/hooks/cohort-profiles/cohort-profiles-api";

export const EVIDENCE_STATUS_LABEL: Record<ProfileCellStatus, string> = {
  EVIDENCED: "Evidenced",
  UNAVAILABLE: "Not yet available",
};

export const APPROVAL_STATUS_LABEL: Record<ProfileCellStatus, string> = {
  EVIDENCED: "Approved",
  UNAVAILABLE: "Not approved",
};
