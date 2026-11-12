import type { ReactElement } from "react";
import Chip from "@mui/material/Chip";
import ScheduleIcon from "@mui/icons-material/Schedule";
import HourglassTopIcon from "@mui/icons-material/HourglassTop";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import BlockIcon from "@mui/icons-material/Block";
import type { PaymentOperationState } from "./payment-operations-api";

type ChipColor = "default" | "info" | "success" | "error" | "warning";

interface StatePresentation {
  label: string;
  color: ChipColor;
  icon: ReactElement;
}

/**
 * Feature 75 state chips. Each state carries a TEXT label and an icon, so the
 * state never depends on colour alone (WCAG 2.2 AA, spec Screen Requirements).
 */
export const STATE_PRESENTATION: Readonly<Record<PaymentOperationState, StatePresentation>> = {
  REQUESTED: { label: "Requested", color: "default", icon: <ScheduleIcon /> },
  AWAITING_PROVIDER: { label: "Awaiting provider", color: "info", icon: <HourglassTopIcon /> },
  SUCCEEDED: { label: "Succeeded", color: "success", icon: <CheckCircleOutlineIcon /> },
  FAILED: { label: "Failed", color: "error", icon: <ErrorOutlineIcon /> },
  INDETERMINATE: { label: "Unknown - being checked", color: "warning", icon: <HelpOutlineIcon /> },
  // Not named by the spec's chip list; shown as its own neutral text label
  // rather than folded into another state (open question in s75.md).
  REVOKED: { label: "Revoked", color: "default", icon: <BlockIcon /> },
};

export function PaymentOperationStateChip({ state }: { state: PaymentOperationState }) {
  const presentation = STATE_PRESENTATION[state];
  return (
    <Chip
      size="small"
      variant="outlined"
      color={presentation.color}
      icon={presentation.icon}
      label={presentation.label}
      data-testid={`payment-operation-state-${state}`}
      sx={{ fontWeight: 500, minHeight: 32 }}
    />
  );
}
