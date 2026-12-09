import { createHash } from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PromotedObjectFacts } from './file-lifecycle-policy.helper';
import { PROMOTED_BUCKET } from './file-object-store.port';

/**
 * Storage-side facts for the quarantine lifecycle (FR-008, FR-009, FR-012).
 *
 * Every Supabase call inspects its resolved `{ data, error }`: a resolved
 * error FAILS the operation (nothing is registered, promoted or reported as
 * succeeded) instead of being logged and ignored.
 */

export const FILE_SCANNER = Symbol('FILE_SCANNER');

/** Scanner vendor and policy are undecided (OWNER-FILE-001): none ships. */
export interface FileScanner {
  policy_version: string;
  scan(bytes: Buffer): Promise<'clean' | 'infected' | 'unscannable'>;
}

export function storageFailure(operation: string): never {
  throw new DomainException(
    ErrorCode.STORAGE_RESULT_ERROR,
    `Storage ${operation} failed; nothing was changed`,
  );
}

/** The immutable address a promoted version lives at (never issuable). */
export function promotedPath(tenantId: string, fileId: string, sha256: string) {
  return `${tenantId}/promoted/${fileId}/${sha256}`;
}

export function sha256Hex(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Download an object and hash it server-side; `{ error }` fails. */
export async function readObject(
  client: SupabaseClient,
  bucket: string,
  path: string,
): Promise<Buffer> {
  const { data, error } = await client.storage.from(bucket).download(path);
  if (error || !data) storageFailure('download');
  return Buffer.from(await data.arrayBuffer());
}

/** The eTag of `name` in a listing already read (no second storage call). */
export function versionFromListing(
  listing: ReadonlyArray<{ name?: string; metadata?: unknown }> | null,
  name: string,
): string | null {
  const meta = listing?.find((f) => f.name === name)?.metadata as
    Record<string, unknown> | undefined;
  return typeof meta?.eTag === 'string' ? meta.eTag : null;
}

/** Provider object version (eTag) from a single-object listing. */
export async function objectVersion(
  client: SupabaseClient,
  bucket: string,
  path: string,
): Promise<string | null> {
  const slash = path.lastIndexOf('/');
  const { data, error } = await client.storage
    .from(bucket)
    .list(path.substring(0, slash), {
      search: path.substring(slash + 1),
      limit: 1,
    });
  if (error) storageFailure('list');
  return versionFromListing(data, path.substring(slash + 1));
}

/** FR-008: the exact confirmed bytes/version that enter quarantine. */
export async function inspectForQuarantine(
  client: SupabaseClient,
  bucket: string,
  path: string,
  listing: ReadonlyArray<{ name?: string; metadata?: unknown }> | null,
): Promise<{ sha256: string; version: string | null; bytes: Buffer }> {
  const bytes = await readObject(client, bucket, path);
  return {
    bytes,
    sha256: sha256Hex(bytes),
    version: versionFromListing(
      listing,
      path.substring(path.lastIndexOf('/') + 1),
    ),
  };
}

/**
 * FR-009: copy the staging object to the promoted address (no upsert, so an
 * existing promoted object is never overwritten) and re-read THAT copy. The
 * promoted bucket is never issued to an upload capability, so the copy is
 * immutable with respect to the issuing capability.
 */
export async function promoteObject(
  client: SupabaseClient,
  bucket: string,
  from: string,
  to: string,
): Promise<PromotedObjectFacts & { bytes: Buffer }> {
  // The staging version at promotion time: an overwrite since confirmation
  // changes it (and the promoted hash below catches a later race).
  const version = await objectVersion(client, bucket, from);
  const staged = await readObject(client, bucket, from);
  const { error } = await client.storage
    .from(PROMOTED_BUCKET)
    .upload(to, staged, {
      contentType: 'application/octet-stream',
      upsert: false,
    });
  if (error) storageFailure('copy');
  const bytes = await readObject(client, PROMOTED_BUCKET, to);
  return {
    sha256: sha256Hex(bytes),
    version,
    immutable: bucket !== PROMOTED_BUCKET,
    bytes,
  };
}
