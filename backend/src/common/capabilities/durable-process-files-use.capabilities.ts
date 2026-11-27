/**
 * Capability ids for feature 15 (durable process), group "files use":
 * attach (BP-FILE-ATTACH-001 / FR-006), read (BP-FILE-READ-001 / FR-010) and
 * cleanup (BP-FILE-CLEANUP-001 / FR-008). Working labels until the ADR-007
 * catalogue binds `catalogue_operation_id` values (LB-09).
 *
 * - `file.attach` is held ON THE BUSINESS RECORD, separately from whatever
 *   authority confirmed the upload: confirmation alone never makes an object
 *   attachable (FR-006).
 * - `file.read` is evaluated on every read and every proxied chunk against the
 *   CURRENT relationship, purpose and scope (FR-010).
 * - `file.cleanup` is an operator/system capability; the cleanup route is
 *   additionally reachable only with the cron secret.
 *
 * A role title or rank never creates any of these. Grants are deny-by-default
 * under OWNER-GRANT-001: no grant source is bound yet, so the default source
 * below answers `false` for every query and every capability-gated operation
 * refuses until a reviewed grant source replaces it.
 */
export const DURABLE_PROCESS_FILES_USE_CAPABILITIES = [
  'file.attach',
  'file.read',
  'file.cleanup',
] as const;

export type DurableProcessFilesUseCapability =
  (typeof DURABLE_PROCESS_FILES_USE_CAPABILITIES)[number];

/** One capability question, always fully scoped (tenant + school + record). */
export interface FilesUseGrantQuery {
  capability: DurableProcessFilesUseCapability;
  tenantId: string;
  organizationId: string;
  actorUserId: string;
  recordType: string;
  recordId: string;
  purpose: string;
}

/** Source of capability grants. Must answer from CURRENT state, never a cache. */
export interface FilesUseGrantSource {
  holds(query: FilesUseGrantQuery): Promise<boolean>;
}

/** DI token for the grant source. */
export const FILES_USE_GRANT_SOURCE = Symbol('FILES_USE_GRANT_SOURCE');

/** OWNER-GRANT-001 undecided: nobody holds any files-use capability. */
export const DENY_ALL_FILES_USE_GRANTS: FilesUseGrantSource = {
  holds: () => Promise.resolve(false),
};

/**
 * Which files-use operations the active release profile admits.
 * OWNER-FILE-001 / LB-06-F15: no uploads, downloads, attachments or exports in
 * release 1, so every flag is false. A compiled-but-not-enabled operation is
 * denied before any domain read or cleanup claim (FR-018).
 */
export interface FilesUseOperationProfile {
  attach: boolean;
  read: boolean;
  cleanup: boolean;
}

export type FilesUseOperation = keyof FilesUseOperationProfile;

/** DI token for the operation profile. */
export const FILES_USE_OPERATION_PROFILE = Symbol(
  'FILES_USE_OPERATION_PROFILE',
);

/** The only profile this build may ship with while OWNER-FILE-001 holds. */
export const FILES_USE_PROFILE_OWNER_FILE_001: Readonly<FilesUseOperationProfile> =
  Object.freeze({ attach: false, read: false, cleanup: false });
