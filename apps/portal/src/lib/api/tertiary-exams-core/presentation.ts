/**
 * Pure presentation rules for the feature 87 screens. Kept free of React so the
 * row tests can assert them directly. None of these decide authority: the
 * backend evaluates windows, transitions and slips; these only describe state.
 */
import type {
  ExamMode,
  ExamModeActivation,
  ExamModeActivationStatus,
  TertiaryExamPeriod,
} from "./types";

/** Latest activation per mode. A mode with no row is not approved (deny by default). */
export function latestModeStatus(
  rows: ExamModeActivation[],
  mode: ExamMode,
): { status: ExamModeActivationStatus | "not_approved"; row: ExamModeActivation | null } {
  let latest: ExamModeActivation | null = null;
  for (const row of rows) {
    if (row.exam_mode !== mode) continue;
    if (!latest || row.activation_version > latest.activation_version) latest = row;
  }
  if (!latest) return { status: "not_approved", row: null };
  return { status: latest.status, row: latest };
}

/** Format an instant in the school timezone with date, time and zone abbreviation. */
export function formatSchoolTime(instant: string | null, timeZone: string | null): string {
  if (!instant) return "Not set";
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return "Not set";
  const options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  };
  try {
    return new Intl.DateTimeFormat("en", { ...options, timeZone: timeZone ?? undefined }).format(date);
  } catch {
    // Unknown zone: show UTC explicitly rather than the browser's zone.
    return new Intl.DateTimeFormat("en", { ...options, timeZone: "UTC" }).format(date);
  }
}

/** Inclusive/exclusive wording for one boundary, taken from the period's own flags. */
export function boundaryWording(edge: "opens" | "closes", inclusive: boolean, when: string): string {
  if (edge === "opens") {
    return inclusive
      ? `Opens ${when}. A registration made at exactly this time is accepted.`
      : `Opens just after ${when}. A registration made at exactly this time is not accepted.`;
  }
  return inclusive
    ? `Closes ${when}. A registration made at exactly this time is still accepted.`
    : `Closes ${when}. A registration made at exactly this time is not accepted.`;
}

export interface PeriodWindowText {
  opens: string;
  closes: string;
}

export function periodWindowText(period: TertiaryExamPeriod, timeZone: string | null): PeriodWindowText | null {
  if (!period.window_opens_at || !period.window_closes_at) return null;
  return {
    opens: boundaryWording("opens", period.window_start_inclusive, formatSchoolTime(period.window_opens_at, timeZone)),
    closes: boundaryWording("closes", period.window_end_inclusive, formatSchoolTime(period.window_closes_at, timeZone)),
  };
}

export interface PeriodLineage {
  key: string;
  current: TertiaryExamPeriod;
  history: TertiaryExamPeriod[];
}

/** Group period versions by period_key: newest version is current, older ones are history. */
export function groupPeriodLineages(periods: TertiaryExamPeriod[]): PeriodLineage[] {
  const byKey = new Map<string, TertiaryExamPeriod[]>();
  for (const period of periods) {
    const key = period.period_key || period.id;
    const list = byKey.get(key) ?? [];
    list.push(period);
    byKey.set(key, list);
  }
  const lineages: PeriodLineage[] = [];
  for (const [key, list] of byKey) {
    const sorted = [...list].sort((a, b) => b.version - a.version);
    lineages.push({ key, current: sorted[0], history: sorted.slice(1) });
  }
  return lineages.sort((a, b) => a.current.name.localeCompare(b.current.name));
}

/** Which lifecycle actions the screen offers. The backend still decides each one. */
export function periodActions(status: string): { publish: boolean; cancel: boolean; supersede: boolean } {
  return {
    publish: status === "draft",
    cancel: status === "draft" || status === "published",
    supersede: status === "published",
  };
}

/** Plain-language label for a period status. */
export function periodStatusLabel(status: string): string {
  switch (status) {
    case "draft":
      return "Draft - not active";
    case "published":
      return "Published";
    case "cancelled":
      return "Cancelled";
    case "superseded":
      return "Superseded";
    default:
      return "Unknown state";
  }
}

/** Plain-language label for a registration status. */
export function registrationStatusLabel(status: string): string {
  switch (status) {
    case "pending":
      return "Under review";
    case "approved":
      return "Approved";
    case "denied":
      return "Denied";
    case "cancelled":
      return "Cancelled";
    case "expired":
      return "Expired";
    case "corrected":
      return "Corrected";
    default:
      return "Unknown state";
  }
}

/** A slip is offered only for an approved registration with a learner recipient. */
export function slipOfferable(registration: { status: string; student_id: string | null }): boolean {
  return registration.status === "approved" && Boolean(registration.student_id);
}

/** Words a slip must never carry: it does not prove payment (US-87.7). */
export const SLIP_FORBIDDEN_WORDS = ["paid", "payment", "fee", "cleared", "settled", "balance", "receipt"];
