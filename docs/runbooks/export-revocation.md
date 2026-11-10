# Runbook: exports (feature 52)

Applies to the durable export lifecycle in `backend/src/export/` (`/api/v1/exports`).
No release profile enables exports in V1 (OWNER-EXPORT-001 Option A); this runbook
exists so that a later profile ships with honest operator wording.

## Revoke access to an export

1. Call `POST /api/v1/exports/:id/revoke` with an `Idempotency-Key`. The export moves to
   `REVOKED_FOR_FUTURE_ACCESS` and every open retrieval grant is revoked.
2. New retrieval grants and renewals are refused. A proxy download in progress stops at
   its next declared chunk boundary (1 MiB).
3. **Previously delivered bytes cannot be recalled.** A file that was already downloaded,
   buffered, viewed, printed, copied or shared stays outside BrightPath control. Never tell
   a school, a parent or a regulator that a revoked file was "recalled", "deleted from
   their device" or "withdrawn"; say that future access was stopped.
4. In incident copy, use: "Access to this export was revoked at <time>. Any copy downloaded
   before then cannot be recalled."

## Export stuck

A job in `SNAPSHOT_BOUND` or `GENERATING` past its age threshold raises the stuck signal.
Re-run generation from the frozen snapshot (same job, same cohort) or cancel it. No tool
marks a job `READY`.

## Partial export

A capped cohort ends `PARTIAL` with `truncation_evidence`. It is never `READY`. Narrow the
filters or raise the limit through a profile change.

## Source corrected after issue

The issued artifact is retained. A correction produces a new, linked export
(`supersedes_id`); the original is never rewritten.

## Receipt store unavailable

If the disclosure receipt cannot be written, the retrieval fails with
`EXPORT.DISCLOSURE.RECEIPT_UNAVAILABLE` before any byte is released. Restore the store and
retry; no grant exists for the failed attempt.
