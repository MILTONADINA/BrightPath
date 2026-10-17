/**
 * Data shaping for the ECD Recent Activity card.
 *
 * Split out of ECDRecentActivity.tsx because a module that exports a component
 * AND plain functions breaks React Fast Refresh for the whole file
 * (react-refresh/only-export-components). Keeping the pure mapping here also
 * lets the tests exercise it without mounting the card.
 */
import { formatDistanceToNow } from "date-fns";
import type { ChildInfo, DailyActivityReport } from "@/lib/api/preprimary";

export type ECDActivityType = "report" | "sent";

export interface ECDActivityEntry {
  id: string;
  childName: string;
  activity: string;
  /** ISO timestamp from the record, or null when the row carries none. */
  at: string | null;
  type: ECDActivityType;
}

/** A report can outlive the active roster (withdrawn child) — say so, don't guess. */
const UNKNOWN_CHILD = "Child not on the current roster";

function resolveChildName(
  roster: ChildInfo[] | undefined,
  studentId: string,
): string {
  const match = roster?.find((child) => child.id === studentId);
  if (!match) return UNKNOWN_CHILD;
  const name = `${match.first_name ?? ""} ${match.last_name ?? ""}`.trim();
  return name || UNKNOWN_CHILD;
}

function millisOf(at: string | null): number {
  if (!at) return 0;
  const ms = new Date(at).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

/** Never invent a time: a row with no usable timestamp says it has none. */
export function formatActivityTime(at: string | null): string {
  if (!at) return "Time not recorded";
  const when = new Date(at);
  if (Number.isNaN(when.getTime())) return "Time not recorded";
  return formatDistanceToNow(when, { addSuffix: true });
}

export function buildActivityEntries(
  reports: DailyActivityReport[] | undefined,
  roster: ChildInfo[] | undefined,
  limit = 8,
): ECDActivityEntry[] {
  const entries: ECDActivityEntry[] = (reports ?? []).map((report) => {
    const sent = Boolean(report.sent_to_parent);
    const at = (sent ? report.sent_at : undefined) ?? report.created_at ?? null;
    return {
      id: `${report.id}-${sent ? "sent" : "recorded"}`,
      childName: resolveChildName(roster, report.student_id),
      activity: sent
        ? "Daily report sent to parents"
        : "Daily report recorded",
      at: at ?? null,
      type: sent ? "sent" : "report",
    };
  });

  return entries
    .sort((a, b) => millisOf(b.at) - millisOf(a.at))
    .slice(0, limit);
}
