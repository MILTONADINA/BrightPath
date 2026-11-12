/**
 * Text for every state the publication screens show. Colour is never the only
 * carrier of meaning: each chip carries its label text.
 */
import type { ChipProps } from "@mui/material/Chip";
import type {
  ClashExceptionStatus,
  TimetableVersionItem,
  TimetableVersionState,
} from "@/hooks/useTimetablePublication";

/** "Version 7", or "Draft: Term 1 timetable" for an unnumbered draft. */
export function versionLabel(v: Pick<TimetableVersionItem, "version_no" | "name" | "state"> | null): string {
  if (!v) return "";
  if (v.version_no !== null) return `Version ${v.version_no}`;
  const kind = v.state === "validated" ? "Validated draft" : "Draft";
  return v.name ? `${kind}: ${v.name}` : kind;
}

export const VERSION_STATE_LABEL: Record<TimetableVersionState, string> = {
  draft: "Draft",
  validated: "Validated",
  published: "Published",
  superseded: "Superseded",
  withdrawn: "Withdrawn",
};

export const VERSION_STATE_COLOR: Record<TimetableVersionState, ChipProps["color"]> = {
  draft: "default",
  validated: "info",
  published: "success",
  superseded: "default",
  withdrawn: "warning",
};

export const EXCEPTION_STATUS_LABEL: Record<ClashExceptionStatus, string> = {
  active: "Active",
  stale: "Stale - needs review",
  expired: "Expired",
  unknown: "Status unknown",
};

export const EXCEPTION_STATUS_COLOR: Record<ClashExceptionStatus, ChipProps["color"]> = {
  active: "success",
  stale: "warning",
  expired: "default",
  unknown: "default",
};

const DELIVERY_LABEL: Record<string, string> = {
  queued: "Queued",
  sent: "Sent",
  failed: "Failed - will retry",
  acknowledged: "Acknowledged",
};

const DELIVERY_COLOR: Record<string, ChipProps["color"]> = {
  queued: "default",
  sent: "info",
  failed: "error",
  acknowledged: "success",
};

export function deliveryLabel(state: string): string {
  return DELIVERY_LABEL[state] ?? "Status unknown";
}

export function deliveryColor(state: string): ChipProps["color"] {
  return DELIVERY_COLOR[state] ?? "default";
}

const COMPLETENESS_REASON: Record<string, string> = {
  no_published_version: "No timetable is published for this period.",
  policy_missing: "No scheduling policy is configured for this school.",
  stale_policy_source:
    "The scheduling policy changed after the timetable was published, so the source version is stale.",
  interval_outside_period: "The interval is outside the academic period, so some data is omitted.",
  withdrawal_scheduled: "A withdrawal is scheduled for the published version.",
};

export function completenessReason(reason: string): string {
  return COMPLETENESS_REASON[reason] ?? "A source version is omitted or stale.";
}

const RESOURCE_KIND: Record<string, string> = {
  room: "Rooms",
  staff: "Staff",
  cohort: "Classes / cohorts",
  resource: "Other resources",
};

export function resourceKindLabel(kind: string): string {
  return RESOURCE_KIND[kind] ?? "Other resources";
}

/** A short, non-identifying reference for an opaque id (never a name). */
export function shortRef(id: string | null | undefined): string {
  if (!id) return "Not recorded";
  return id.slice(0, 8);
}
