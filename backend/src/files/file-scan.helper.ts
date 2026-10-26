import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  FILE_SCAN_INSPECT_BYTES,
  FILE_SCAN_MAX_ATTEMPTS,
  FILE_SCAN_POLICY_VERSION,
  FILE_SCAN_STALE_MS,
  FILE_SCAN_TIMEOUT_MS,
  FileIngestState,
} from './file-ingest-state';
import { inspectObjectBytes } from './file-inspection.helper';
import { assertSafeTenantPath } from './path-safety.helper';

/** The file_records columns one scan attempt reads and settles. */
export interface ScanRecord {
  id: string;
  tenant_id: string;
  path: string;
  mime_type: string;
  size_bytes: bigint | number;
  object_etag: string | null;
  ingest_state: string;
  scan_attempts: number;
  scan_started_at: Date | null;
}

interface ListEntry {
  name: string;
  metadata?: { size?: number; eTag?: string } | null;
}

/** Narrow structural view of the storage client the scan needs. */
export interface ScanStorageClient {
  storage: {
    from(bucket: string): {
      list(
        prefix: string,
        options: { search: string; limit: number },
      ): Promise<{ data: ListEntry[] | null; error: unknown }>;
      createSignedUrl(
        path: string,
        expiresIn: number,
      ): Promise<{ data: { signedUrl: string } | null; error: unknown }>;
      remove(paths: string[]): Promise<{ error: { message?: string } | null }>;
    };
  };
}

/** `fetch`-shaped byte reader, injectable so tests never touch the network. */
export type ScanFetch = (
  url: string,
  init: { headers: Record<string, string>; signal: AbortSignal },
) => Promise<{
  status: number;
  body: ReadableStream<Uint8Array> | null;
}>;

export type ScanPrisma = Pick<PrismaService, 'file_records'>;

export interface ScanDeps {
  prisma: ScanPrisma;
  client: ScanStorageClient;
  bucket: string;
  logger: Logger;
  fetchImpl: ScanFetch;
  now?: () => Date;
}

/** Inconclusive: provider outage, timeout, or a response we could not trust. */
export class ScanUnavailableError extends Error {}

export type ScanOutcome =
  | { kind: 'usable'; adoptedEtag?: string }
  | { kind: 'rejected'; reason: string; bytesPresent: boolean }
  | { kind: 'unavailable'; reason: string };

/** True when this row may be claimed for an inspection attempt right now. */
export function isScanClaimable(record: ScanRecord, now: Date): boolean {
  if (record.scan_attempts >= FILE_SCAN_MAX_ATTEMPTS) return false;
  const state = record.ingest_state as FileIngestState;
  if (state === FileIngestState.QUARANTINED) return true;
  return (
    state === FileIngestState.SCAN_PENDING &&
    (record.scan_started_at === null ||
      record.scan_started_at.getTime() < now.getTime() - FILE_SCAN_STALE_MS)
  );
}

/**
 * True when the row exhausted its attempts and is still not terminal. Without
 * a settle step such a row answered FILE_NOT_READY forever and its stored
 * object was never reaped; it is rejected (and its bytes removed) instead.
 */
export function isScanExhausted(record: ScanRecord, now: Date): boolean {
  if (record.scan_attempts < FILE_SCAN_MAX_ATTEMPTS) return false;
  const state = record.ingest_state as FileIngestState;
  if (state === FileIngestState.QUARANTINED) return true;
  return (
    state === FileIngestState.SCAN_PENDING &&
    (record.scan_started_at === null ||
      record.scan_started_at.getTime() < now.getTime() - FILE_SCAN_STALE_MS)
  );
}

/** Something to do for this row now: inspect it, or settle an exhausted one. */
export function isScanActionable(record: ScanRecord, now: Date): boolean {
  return isScanClaimable(record, now) || isScanExhausted(record, now);
}

/**
 * Atomically claim one row for inspection: QUARANTINED, or an abandoned
 * SCAN_PENDING claim, moves to SCAN_PENDING with the attempt counted. Exactly
 * one concurrent claimant wins; every other caller sees count 0.
 */
export async function claimFileForScan(
  prisma: ScanPrisma,
  record: Pick<ScanRecord, 'id' | 'tenant_id'>,
  now: Date,
): Promise<boolean> {
  const stale = new Date(now.getTime() - FILE_SCAN_STALE_MS);
  const claim = await prisma.file_records.updateMany({
    where: {
      id: record.id,
      tenant_id: record.tenant_id,
      deleted_at: null,
      scan_attempts: { lt: FILE_SCAN_MAX_ATTEMPTS },
      OR: [
        { ingest_state: FileIngestState.QUARANTINED },
        {
          ingest_state: FileIngestState.SCAN_PENDING,
          OR: [{ scan_started_at: null }, { scan_started_at: { lt: stale } }],
        },
      ],
    },
    data: {
      ingest_state: FileIngestState.SCAN_PENDING,
      scan_started_at: now,
      scan_attempts: { increment: 1 },
    },
  });
  return claim.count === 1;
}

/**
 * The object at the path must still be the exact object that was confirmed:
 * same eTag and byte count as recorded. Anything else is a substitution and
 * can never be promoted.
 */
export async function verifyExactObject(
  client: ScanStorageClient,
  bucket: string,
  record: ScanRecord,
): Promise<'match' | 'missing' | 'substituted' | 'unavailable'> {
  const slash = record.path.lastIndexOf('/');
  const { data, error } = await client.storage
    .from(bucket)
    .list(record.path.substring(0, slash), {
      search: record.path.substring(slash + 1),
      limit: 1,
    });
  if (error || !Array.isArray(data)) return 'unavailable';
  const entry = data.find((e) => e.name === record.path.substring(slash + 1));
  if (!entry) return 'missing';
  // No recorded eTag (an old-writer row) is not evidence of substitution;
  // it is inconclusive and can never lead to a deletion.
  if (!record.object_etag) return 'unavailable';
  const meta = entry.metadata ?? undefined;
  if (
    meta?.eTag !== record.object_etag ||
    meta?.size !== Number(record.size_bytes)
  ) {
    return 'substituted';
  }
  return 'match';
}

/**
 * A row written by the pre-lifecycle writer (between the expand migration and
 * the code deploy) has no recorded eTag, so there is nothing to compare. It is
 * not a substitution: pin the object currently at the path as the one being
 * inspected, provided its size still equals the confirmed size. The eTag is
 * persisted only together with a usable verdict (see settleScan).
 */
async function pinLegacyObject(
  client: ScanStorageClient,
  bucket: string,
  record: ScanRecord,
): Promise<
  { status: 'pinned'; etag: string } | { status: 'missing' | 'unavailable' }
> {
  const slash = record.path.lastIndexOf('/');
  const name = record.path.substring(slash + 1);
  const { data, error } = await client.storage
    .from(bucket)
    .list(record.path.substring(0, slash), { search: name, limit: 1 });
  if (error || !Array.isArray(data)) return { status: 'unavailable' };
  const meta = data.find((e) => e.name === name)?.metadata;
  if (!data.some((e) => e.name === name)) return { status: 'missing' };
  // Nothing recorded to compare against: a missing eTag or a size that
  // differs cannot prove substitution, so it is inconclusive (retried, never
  // rejected and never deleted).
  if (!meta?.eTag || meta.size !== Number(record.size_bytes)) {
    return { status: 'unavailable' };
  }
  return { status: 'pinned', etag: meta.eTag };
}

/**
 * Read at most FILE_SCAN_INSPECT_BYTES of the object through a server-minted
 * short-lived capability. The reader is capped regardless of whether the
 * provider honours the Range header, and aborted on timeout.
 */
export async function fetchLeadingBytes(
  client: ScanStorageClient,
  bucket: string,
  path: string,
  fetchImpl: ScanFetch,
  timeoutMs = FILE_SCAN_TIMEOUT_MS,
): Promise<Uint8Array> {
  const signed = await client.storage.from(bucket).createSignedUrl(path, 60);
  if (signed.error || !signed.data?.signedUrl) {
    throw new ScanUnavailableError('inspection capability unavailable');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(signed.data.signedUrl, {
      headers: { Range: `bytes=0-${FILE_SCAN_INSPECT_BYTES - 1}` },
      signal: controller.signal,
    });
    if (![200, 206].includes(response.status) || !response.body) {
      throw new ScanUnavailableError(
        `inspection read status ${response.status}`,
      );
    }
    return await readCapped(response.body, FILE_SCAN_INSPECT_BYTES);
  } catch (error) {
    if (error instanceof ScanUnavailableError) throw error;
    throw new ScanUnavailableError(
      `inspection read failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  } finally {
    clearTimeout(timer);
  }
}

async function readCapped(
  body: ReadableStream<Uint8Array>,
  cap: number,
): Promise<Uint8Array> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (total < cap) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.length;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  const out = new Uint8Array(Math.min(total, cap));
  let offset = 0;
  for (const chunk of chunks) {
    const take = Math.min(chunk.length, out.length - offset);
    out.set(chunk.subarray(0, take), offset);
    offset += take;
    if (offset >= out.length) break;
  }
  return out;
}

/** Decide one claimed row's outcome without touching the database. */
export async function inspectClaimedFile(
  deps: ScanDeps,
  record: ScanRecord,
): Promise<ScanOutcome> {
  try {
    assertSafeTenantPath(record.path, record.tenant_id);
  } catch {
    return { kind: 'rejected', reason: 'unsafe-path', bytesPresent: false };
  }
  let adoptedEtag: string | undefined;
  let identity: Awaited<ReturnType<typeof verifyExactObject>>;
  if (record.object_etag) {
    identity = await verifyExactObject(deps.client, deps.bucket, record);
  } else {
    const pinned = await pinLegacyObject(deps.client, deps.bucket, record);
    identity = pinned.status === 'pinned' ? 'match' : pinned.status;
    if (pinned.status === 'pinned') adoptedEtag = pinned.etag;
  }
  if (identity === 'unavailable') {
    return { kind: 'unavailable', reason: 'storage-listing-unavailable' };
  }
  if (identity === 'missing') {
    return { kind: 'rejected', reason: 'object-missing', bytesPresent: false };
  }
  if (identity === 'substituted') {
    return {
      kind: 'rejected',
      reason: 'object-substituted',
      bytesPresent: true,
    };
  }
  let bytes: Uint8Array;
  try {
    bytes = await fetchLeadingBytes(
      deps.client,
      deps.bucket,
      record.path,
      deps.fetchImpl,
    );
  } catch (error) {
    // fetchLeadingBytes only ever throws ScanUnavailableError.
    return { kind: 'unavailable', reason: (error as Error).message };
  }
  const verdict = inspectObjectBytes(bytes, record.mime_type);
  if (verdict.verdict === 'clean') {
    return adoptedEtag ? { kind: 'usable', adoptedEtag } : { kind: 'usable' };
  }
  return { kind: 'rejected', reason: verdict.reason, bytesPresent: true };
}

/**
 * Persist the outcome of a claimed attempt. Every write is predicated on the
 * row still being this attempt's SCAN_PENDING claim, so a reclaimed stale
 * attempt can never overwrite a later conclusive result. When the claim was
 * lost, the row's actual state is reported — never the intended one.
 */
export async function settleScan(
  deps: ScanDeps,
  record: ScanRecord,
  outcome: ScanOutcome,
): Promise<FileIngestState> {
  const now = (deps.now ?? (() => new Date()))();
  if (outcome.kind === 'unavailable') {
    deps.logger.warn(
      `File scan inconclusive for ${record.id} (attempt ${record.scan_attempts + 1}): ${outcome.reason}`,
    );
    return applySettle(deps, record, {
      ingest_state: FileIngestState.QUARANTINED,
    });
  }
  if (outcome.kind === 'usable') {
    return applySettle(
      deps,
      record,
      {
        ingest_state: FileIngestState.USABLE,
        scanned_at: now,
        scan_policy_version: FILE_SCAN_POLICY_VERSION,
        ...(outcome.adoptedEtag ? { object_etag: outcome.adoptedEtag } : {}),
      },
      Boolean(outcome.adoptedEtag),
    );
  }
  let bytesRemoved = !outcome.bytesPresent;
  if (outcome.bytesPresent) {
    // INV-STORAGE-001: the removal outcome is observed, never assumed.
    const removed = await deps.client.storage
      .from(deps.bucket)
      .remove([record.path])
      .catch((e: unknown) => ({ error: { message: String(e) } }));
    bytesRemoved = !removed?.error;
    if (!bytesRemoved) {
      deps.logger.error(
        `ORPHANED REJECTED UPLOAD "${record.path}" (${outcome.reason}): storage delete refused — ${removed?.error?.message ?? 'no result'}`,
      );
    }
  }
  deps.logger.warn(
    `File ${record.id} rejected by ${FILE_SCAN_POLICY_VERSION}: ${outcome.reason} (bytesRemoved=${bytesRemoved})`,
  );
  return applySettle(deps, record, {
    ingest_state: FileIngestState.REJECTED,
    scanned_at: now,
    scan_policy_version: FILE_SCAN_POLICY_VERSION,
    rejection_reason: bytesRemoved
      ? outcome.reason
      : `${outcome.reason};bytes-orphaned`,
  });
}

async function applySettle(
  deps: ScanDeps,
  record: ScanRecord,
  data: {
    ingest_state: FileIngestState;
    scanned_at?: Date;
    scan_policy_version?: string;
    rejection_reason?: string;
    object_etag?: string;
  },
  requireNullEtag = false,
): Promise<FileIngestState> {
  const applied = await deps.prisma.file_records.updateMany({
    where: {
      id: record.id,
      tenant_id: record.tenant_id,
      ingest_state: FileIngestState.SCAN_PENDING,
      // An adopted eTag may only land on a row that still has none.
      ...(requireNullEtag ? { object_etag: null } : {}),
    },
    data,
  });
  if (applied.count === 1) return data.ingest_state;
  deps.logger.warn(
    `File scan settle for ${record.id} lost its claim; reporting the row's actual state`,
  );
  const current = await deps.prisma.file_records.findFirst({
    where: { id: record.id, tenant_id: record.tenant_id },
    select: { ingest_state: true },
  });
  return (current?.ingest_state as FileIngestState) ?? FileIngestState.REJECTED;
}

/** One complete attempt: claim → inspect → settle. Returns the final state. */
export async function runFileScan(
  deps: ScanDeps,
  record: ScanRecord,
): Promise<FileIngestState> {
  const now = (deps.now ?? (() => new Date()))();
  if (isScanExhausted(record, now)) return settleExhaustedFile(deps, record);
  if (!isScanClaimable(record, now)) {
    return record.ingest_state as FileIngestState;
  }
  const claimed = await claimFileForScan(deps.prisma, record, now);
  if (!claimed) return FileIngestState.SCAN_PENDING;
  const outcome = await inspectClaimedFile(deps, record);
  return settleScan(deps, record, outcome);
}

/**
 * Terminal settle for a row that used every attempt without a conclusive
 * result: take the claim (no further attempt is counted), then reject it with
 * the stored object removed, exactly like any other rejection. The REJECTED
 * row then ages out through the normal purge window.
 */
export async function settleExhaustedFile(
  deps: ScanDeps,
  record: ScanRecord,
): Promise<FileIngestState> {
  const now = (deps.now ?? (() => new Date()))();
  const stale = new Date(now.getTime() - FILE_SCAN_STALE_MS);
  const claim = await deps.prisma.file_records.updateMany({
    where: {
      id: record.id,
      tenant_id: record.tenant_id,
      deleted_at: null,
      scan_attempts: { gte: FILE_SCAN_MAX_ATTEMPTS },
      OR: [
        { ingest_state: FileIngestState.QUARANTINED },
        {
          ingest_state: FileIngestState.SCAN_PENDING,
          OR: [{ scan_started_at: null }, { scan_started_at: { lt: stale } }],
        },
      ],
    },
    data: { ingest_state: FileIngestState.SCAN_PENDING, scan_started_at: now },
  });
  if (claim.count !== 1) return FileIngestState.SCAN_PENDING;
  return settleScan(deps, record, {
    kind: 'rejected',
    reason: 'scan-attempts-exhausted',
    bytesPresent: true,
  });
}
