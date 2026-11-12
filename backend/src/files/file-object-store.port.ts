/**
 * Object-store port for the private file lifecycle and issued artifacts.
 * Real provider calls stay behind this interface; tests bind an in-memory
 * store, which is what makes the staging replay/overwrite points testable.
 */
export const FILE_OBJECT_STORE = Symbol('FILE_OBJECT_STORE');

/**
 * Client-writable (by one-purpose capability) staging bucket. Names match the
 * private bucket catalogue in file-bucket-policy.helper.ts; buckets are
 * provisioned through the Storage API (owner runbook), never by SQL.
 */
export const STAGING_BUCKET = 'file-staging';
/** Promoted immutable versions: no client or staging-capability write grant. */
export const PROMOTED_BUCKET = 'file-promoted';
/** Content-addressed issued-document artifacts: backend write only. */
export const ISSUED_BUCKET = 'issued-documents';

export interface StoredObjectVersion {
  /** Provider version identity (eTag or equivalent). */
  version: string;
  bytes: Buffer;
  contentType?: string;
}

export type WriteOnceOutcome = 'CREATED' | 'EXISTS';

export interface FileObjectStorePort {
  /** Read the current object (and its provider version) or null if absent. */
  readObject(bucket: string, path: string): Promise<StoredObjectVersion | null>;
  /** Create an object; never overwrite. EXISTS when the address is taken. */
  writeOnce(
    bucket: string,
    path: string,
    bytes: Buffer,
    contentType: string,
  ): Promise<WriteOnceOutcome>;
  /** One-purpose, short-lived transfer capability for one staging address. */
  createUploadCapability(
    bucket: string,
    path: string,
  ): Promise<{ url: string } | undefined>;
  /** Mint a bounded one-purpose read capability for an exact object. */
  signRead(
    bucket: string,
    path: string,
    ttlSeconds: number,
    downloadName?: string,
  ): Promise<string | undefined>;
}
