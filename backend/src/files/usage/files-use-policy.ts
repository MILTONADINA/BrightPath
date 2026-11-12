import type { Prisma } from '@prisma/client';

/**
 * Pluggable, deny-by-default policy inputs for the files-use operations.
 *
 * Neither the feature spec nor BLUEPRINT.md enumerates which business records
 * may carry an attachment, for which purposes, or which read mode a purpose
 * uses. Each is therefore an injected registry whose shipped default admits
 * nothing (record types) or picks the conservative option (read mode), and the
 * owning feature registers its own entry when its row is specified.
 */

/** The business record an attachment links to, as resolved server-side. */
export interface ResolvedFileRecord {
  /** False when the record was withdrawn, closed, deleted or revoked. */
  live: boolean;
}

/** Scope of a record lookup: always tenant + school, never caller-chosen. */
export interface FileRecordLookup {
  tenantId: string;
  organizationId: string;
  recordId: string;
}

/**
 * Resolves one business record type inside the attach/read transaction.
 * MUST predicate tenant_id AND the school (organization_id) explicitly:
 * Prisma runs as service_role and bypasses RLS.
 */
export interface FileRecordResolver {
  readonly recordType: string;
  readonly purposes: readonly string[];
  resolve(
    tx: Prisma.TransactionClient,
    lookup: FileRecordLookup,
  ): Promise<ResolvedFileRecord | null>;
}

/** DI token: the registered record resolvers. Default: none (deny all). */
export const FILES_RECORD_RESOLVERS = Symbol('FILES_RECORD_RESOLVERS');

export function findRecordResolver(
  resolvers: readonly FileRecordResolver[],
  recordType: string,
  purpose: string,
): FileRecordResolver | null {
  return (
    resolvers.find(
      (r) => r.recordType === recordType && r.purposes.includes(purpose),
    ) ?? null
  );
}

/** How bytes are disclosed for one read (FR-010). */
export type FileReadMode = 'CAPABILITY' | 'PROXY';

/** Chooses the read mode from the object's purpose. */
export type FileReadModePolicy = (purpose: string) => FileReadMode;

/** DI token for the read-mode policy. */
export const FILES_READ_MODE_POLICY = Symbol('FILES_READ_MODE_POLICY');

/**
 * Default: PROXY for every purpose. It is the only mode in which revocation
 * takes effect before the capability's own expiry (at the next chunk), so it
 * is the conservative choice until a purpose is approved for direct issue.
 */
export const PROXY_ONLY_READ_MODE_POLICY: FileReadModePolicy = () => 'PROXY';
