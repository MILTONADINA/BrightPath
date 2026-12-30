import { type UtilizationReport as Report } from "@/hooks/useTimetablePublication";

/** True only for the server's explicit `true`; never inferred from an empty reason list. */
export function isReportComplete(report: Report | null | undefined): boolean {
  return report?.completeness?.complete === true;
}
