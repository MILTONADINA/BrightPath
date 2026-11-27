import { type ExitItemState, type ExitWorkItem } from "./accessCapabilities";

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
