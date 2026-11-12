/**
 * Feature 08 (FR-001, FR-003, FR-004; US-08.1, US-08.3): tenant settings pages
 * read the release-profile claim cells through GET /profile/claims (the same
 * authenticated, online-only read as the platform Profile Claims panel) and
 * look up one cell per subject. A missing cell is UNAVAILABLE: nothing is
 * assumed available, approved or "coming soon" (BP-BLUEPRINT-0022-AC-001).
 *
 * OPEN QUESTION (feature 08, Screen Requirements): the claims projection
 * names no canonical dimension key for languages, accessibility preferences
 * or telemetry inventories. The aliases below are accepted; when the profile
 * carries none of them every subject stays UNAVAILABLE (deny by default) until
 * the owner fixes the dimension vocabulary in the release-profile schema.
 */
import { useCallback, useMemo } from "react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useProfileClaims } from "./useProfileClaims";
import type {
  CohortErrorKind,
  ProfileCellStatus,
  ProfileClaimCell,
} from "./cohort-profiles-api";

/** Dimension keys a settings page reads, with the accepted aliases. */
export const EVIDENCE_DIMENSIONS = {
  country: ["country"],
  preset: ["preset", "country_preset"],
  provider: ["provider"],
  locale: ["locale", "language"],
  accessibility: ["accessibility", "a11y_preference"],
  telemetry: ["telemetry", "signal_inventory"],
} as const;

export type EvidenceDimension = keyof typeof EVIDENCE_DIMENSIONS;

export type EvidenceViewState = "offline" | "loading" | "error" | "ready";

export interface ProfileEvidenceCells {
  state: EvidenceViewState;
  errorKind: CohortErrorKind | null;
  refetch: () => void;
  profile: { profile_key: string; version: number } | null;
  /** Every cell of a dimension (aliases merged), sorted by label. */
  cellsOf: (dimension: EvidenceDimension) => ProfileClaimCell[];
  /** Status of one subject; a missing cell is UNAVAILABLE. */
  statusOf: (dimension: EvidenceDimension, subject: string) => ProfileCellStatus;
  isEvidenced: (dimension: EvidenceDimension, subject: string) => boolean;
}

function normalise(value: string): string {
  return value.trim().toLowerCase();
}

function cellKey(dimension: string, subject: string): string {
  return `${normalise(dimension)}:${normalise(subject)}`;
}

/** Canonical dimension of a stored cell, or null when no page reads it. */
export function canonicalDimension(dimension: string): EvidenceDimension | null {
  const d = normalise(dimension);
  for (const [key, aliases] of Object.entries(EVIDENCE_DIMENSIONS)) {
    if ((aliases as readonly string[]).includes(d)) return key as EvidenceDimension;
  }
  return null;
}

/** Pure lookup table: canonical dimension:subject to status. */
export function indexEvidenceCells(
  cells: readonly ProfileClaimCell[],
): Map<string, ProfileClaimCell> {
  const index = new Map<string, ProfileClaimCell>();
  for (const cell of cells) {
    const dimension = canonicalDimension(cell.dimension);
    if (!dimension) continue;
    const key = cellKey(dimension, cell.subject);
    const prior = index.get(key);
    // Two cells for one subject: the stricter (UNAVAILABLE) wins.
    if (!prior || cell.status !== "EVIDENCED") index.set(key, cell);
  }
  return index;
}

export function useProfileEvidenceCells(): ProfileEvidenceCells {
  const online = useOnlineStatus();
  const { isLoading, errorKind, refetch, data } = useProfileClaims(online);

  const index = useMemo(() => indexEvidenceCells(data?.cells ?? []), [data]);

  const cellsOf = useCallback(
    (dimension: EvidenceDimension) =>
      [...index.entries()]
        .filter(([key]) => key.startsWith(`${dimension}:`))
        .map(([, cell]) => cell)
        .sort((a, b) => a.label.localeCompare(b.label)),
    [index],
  );

  const statusOf = useCallback(
    (dimension: EvidenceDimension, subject: string): ProfileCellStatus =>
      index.get(cellKey(dimension, subject))?.status === "EVIDENCED"
        ? "EVIDENCED"
        : "UNAVAILABLE",
    [index],
  );

  let state: EvidenceViewState = "ready";
  if (!online) state = "offline";
  else if (isLoading) state = "loading";
  else if (errorKind || !data) state = "error";

  return {
    state,
    errorKind: online ? errorKind ?? (data || isLoading ? null : "error") : null,
    refetch: () => void refetch(),
    profile: data?.profile ?? null,
    cellsOf,
    statusOf,
    isEvidenced: (dimension, subject) => statusOf(dimension, subject) === "EVIDENCED",
  };
}
