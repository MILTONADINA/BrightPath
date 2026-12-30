/**
 * Feature 08 status chip: the state is spoken in words with an icon, never by
 * colour alone (WCAG 2.2 AA, UX_SPEC). There is no "coming soon" wording and
 * no date: an unevidenced cell is simply not yet available (FR-001).
 */
import Chip from "@mui/material/Chip";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import RemoveCircleOutlineIcon from "@mui/icons-material/RemoveCircleOutline";
import type { ProfileCellStatus } from "@/hooks/cohort-profiles/cohort-profiles-api";
import { EVIDENCE_STATUS_LABEL } from "./EvidenceStatusChip.helpers";

export function EvidenceStatusChip({
  status,
  labels = EVIDENCE_STATUS_LABEL,
}: {
  status: ProfileCellStatus;
  labels?: Record<ProfileCellStatus, string>;
}) {
  const evidenced = status === "EVIDENCED";
  return (
    <Chip
      size="small"
      variant={evidenced ? "filled" : "outlined"}
      color={evidenced ? "success" : "default"}
      icon={
        evidenced ? (
          <CheckCircleOutlineIcon aria-hidden="true" />
        ) : (
          <RemoveCircleOutlineIcon aria-hidden="true" />
        )
      }
      label={labels[status]}
    />
  );
}
