/**
 * Exit checklist display text (FEATURE-30 FR-013, FR-017): the label for each
 * work item kind and the text for each item state. Kept apart from
 * ExitChecklist.tsx so that file exports only components (React Fast Refresh).
 */
import type { ExitItemState, ExitWorkItem } from "./accessCapabilities";

export const EXIT_ITEM_LABEL: Record<ExitWorkItem["kind"], string> = {
  GRANTS: "Access grants",
  SESSIONS: "Signed-in sessions",
  ASSETS: "Assets",
  HANDOVER: "Handover",
  RETENTION: "Records retention",
  PAYROLL_RECOVERY: "Payslip access and payroll recovery",
};

export const EXIT_STATE_TEXT: Record<ExitItemState, string> = {
  PENDING: "Waiting",
  DONE: "Done",
  FAILED: "Failed - will be retried",
  PRESERVED: "Kept - authorized access stays",
  OPEN_ELSEWHERE: "Open - tracked outside access",
};
