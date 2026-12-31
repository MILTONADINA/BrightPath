/**
 * Feature 80 FR-024 / FR-025. A record is in force while no other record
 * supersedes it. The database keeps a correction in its target's surface,
 * artifact, catalogue and kind, and makes it newer, so a reader that filters on
 * any of those and takes the newest rows always sees the successor too.
 */
export interface LineageRow {
  id?: string;
  supersedes_id?: string | null;
}

export function evidenceInForce<T extends LineageRow>(rows: readonly T[]): T[] {
  const superseded = new Set(
    rows.map((r) => r.supersedes_id).filter((id): id is string => !!id),
  );
  return rows.filter((r) => !r.id || !superseded.has(r.id));
}

/**
 * The evidence in force for the newest artifact, rows given newest first. The
 * newest artifact is that of the newest original record: correcting an older
 * artifact's record does not make that artifact current again.
 */
export function newestArtifactInForce<
  T extends LineageRow & { artifact_digest: string },
>(rows: readonly T[]): T[] {
  const live = evidenceInForce(rows);
  const newest = rows.find((r) => !r.supersedes_id) ?? live[0];
  return live.filter((r) => r.artifact_digest === newest?.artifact_digest);
}
