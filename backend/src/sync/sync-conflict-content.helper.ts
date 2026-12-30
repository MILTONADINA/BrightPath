import { DomainException } from '../common/errors/domain.exception';
import {
  recordAccess,
  type ConflictReader,
  type RecordAccess,
} from './sync-conflict-read-rule.helper';
import type { SyncableTable } from './sync-helper.service';

type Row = Record<string, unknown>;

/** Detail keys that say something about a stored record. */
const STORED_FACTS = [
  'server_id',
  'server_updated_at',
  'server_record',
  'server_version',
  'conflict_id',
  'tombstone_token',
];

export function isRow(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The stored row an answer is about: its retained copy first, then its id. */
export function storedRecordId(source: Row, fallback?: unknown): unknown {
  for (const copy of [source.server_version, source.server_record]) {
    if (isRow(copy) && typeof copy.id === 'string') return copy.id;
  }
  return source.server_id ?? source.record_id ?? fallback;
}

/**
 * A refusal to a caller who may not read the record keeps only its code; a
 * deleted record the caller's scope covers keeps its ids, never its content.
 */
export async function redactConflictError(
  error: unknown,
  kind: SyncableTable | null,
  fallbackId: unknown,
  reader: () => ConflictReader,
): Promise<unknown> {
  if (!(error instanceof DomainException) || !error.details) return error;
  const { details } = error;
  if (!STORED_FACTS.some((key) => key in details)) return error;
  const id = storedRecordId(details, fallbackId);
  const access = await recordAccess(kind, id, reader());
  if (access === 'READ') return error;
  const safe: Row = { ...details };
  delete safe.server_record;
  if ('server_version' in safe) safe.server_version = null;
  if (access === 'NONE') {
    for (const key of [...STORED_FACTS, 'record_id', 'withdrawn']) {
      delete safe[key];
    }
  }
  return new DomainException(error.code, error.message, safe);
}

/**
 * A conflict read or resolution result: each retained version. Where the
 * record is not one a normal read returns, or no server record is retained,
 * neither version's content is sent. The authored version is published as a
 * required object, so it is emptied, not removed.
 */
export function redactConflictBody(
  body: unknown,
  access: RecordAccess,
): unknown {
  if (!isRow(body) || !('server_version' in body)) return body;
  const safe: Row = { ...body };
  if (access !== 'READ' || !isRow(body.server_version)) {
    safe.server_version = null;
    if ('authored_version' in safe) safe.authored_version = {};
  }
  if (Array.isArray(body.resolutions)) {
    safe.resolutions = body.resolutions.map((entry) =>
      redactConflictBody(entry, access),
    );
  }
  return safe;
}

/** A batch item names its stored record only to a caller who may read it. */
export async function redactBatchItem(
  item: unknown,
  kind: SyncableTable | null,
  reader: () => ConflictReader,
): Promise<unknown> {
  if (!isRow(item) || !('server_id' in item)) return item;
  const access = await recordAccess(kind, item.server_id, reader());
  if (access !== 'NONE') return item;
  const { server_id: _id, server_updated_at: _at, ...safe } = item;
  return safe;
}
