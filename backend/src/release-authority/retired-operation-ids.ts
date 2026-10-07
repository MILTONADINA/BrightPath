/**
 * INV-AUTHZ-031 — a `catalogue_operation_id` is immutable (ADR-007 §1).
 *
 * When a handler, Edge entrypoint, cron, queue job or startup effect is
 * removed or renamed, its identifier is recorded here instead of silently
 * disappearing. Every issued identifier also stays in the append-only ledger
 * `issued-operation-ids.json`. Gate [59] (`--check` and `--write`) fails when a
 * ledger identifier is neither catalogued nor recorded here, when an entry
 * leaves either list relative to HEAD or a committed version, and when a
 * recorded identifier is reused. A profile can therefore never enable a
 * different operation under an old name.
 */
export const RETIRED_OPERATION_IDS: readonly string[] = [];
