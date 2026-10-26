/**
 * INV-STORAGE-004 — private upload ingest lifecycle.
 *
 * Mirrors the `file_records.ingest_state` CHECK vocabulary exactly
 * (INV-CONTRACT-022). Confirmation lands only in QUARANTINED; the scan
 * operation claims SCAN_PENDING and settles USABLE or REJECTED; an
 * inconclusive inspection releases back to QUARANTINED.
 */
export enum FileIngestState {
  QUARANTINED = 'quarantined',
  SCAN_PENDING = 'scan_pending',
  USABLE = 'usable',
  REJECTED = 'rejected',
}

/**
 * The inspection this repository implements: byte-signature verification of
 * the stored object against its stored MIME type, plus script-bearing content
 * detection. It is NOT the malware/content-policy decision OWNER-FILE-001
 * reserves; a future scanner is a new policy version, never a silent upgrade.
 */
export const FILE_SCAN_POLICY_VERSION = 'sig-v1';

/**
 * `file_records.scan_policy_version` of a row registered before the lifecycle
 * existed. The migration queues it as SCAN_PENDING with no `scanned_at`; it is
 * served only after a scan settles it USABLE (never as inspected before).
 */
export const LEGACY_PREINSPECTION_POLICY_VERSION = 'legacy-preinspection';

/**
 * Evidence state of a stored key that has NO file record at all (the retired
 * writer's exact key shape). Its bytes were never inspected; this label tells
 * the client so. It is not a `file_records` value.
 */
export const LEGACY_UNSCANNED_POLICY_VERSION = 'legacy-preinspection-unscanned';

/** After this many inconclusive attempts a row waits for operator review. */
export const FILE_SCAN_MAX_ATTEMPTS = 5;

/** A SCAN_PENDING claim older than this is abandoned and may be reclaimed. */
export const FILE_SCAN_STALE_MS = 10 * 60 * 1000;

/** Bytes inspected per object; enough for every allow-listed signature. */
export const FILE_SCAN_INSPECT_BYTES = 4096;

/** Upper bound on one inspection fetch, including the signed-URL mint. */
export const FILE_SCAN_TIMEOUT_MS = 8000;

/** Rows one cron sweep will attempt — bounded per CLAUDE.md. */
export const FILE_SCAN_SWEEP_BATCH = 50;
