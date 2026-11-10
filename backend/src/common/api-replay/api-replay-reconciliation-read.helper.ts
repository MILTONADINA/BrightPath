/**
 * BPB-API-REPLAY FR-010 — keyset cursor and state projection for the narrow
 * reconciliation reads. State only: never a payload the caller does not own.
 */
export interface ApiReplayKeysetCursor {
  readonly createdAt: Date;
  readonly id: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function encodeApiReplayCursor(c: ApiReplayKeysetCursor): string {
  return Buffer.from(`${c.createdAt.toISOString()}|${c.id}`).toString(
    'base64url',
  );
}

/** Returns null for a malformed cursor (the caller refuses it). */
export function decodeApiReplayCursor(
  raw: string,
): ApiReplayKeysetCursor | null {
  const [iso, id] = Buffer.from(raw, 'base64url').toString('utf8').split('|');
  const createdAt = new Date(iso ?? '');
  if (!id || !UUID.test(id) || Number.isNaN(createdAt.getTime())) return null;
  return { createdAt, id };
}

/** Keyset predicate on (created_at, id) ascending. */
export function apiReplayKeysetWhere(c: ApiReplayKeysetCursor | null) {
  if (!c) return {};
  return {
    OR: [
      { created_at: { gt: c.createdAt } },
      { created_at: c.createdAt, id: { gt: c.id } },
    ],
  };
}
