/**
 * INV-AUTHZ-031 — a `catalogue_operation_id` is immutable (ADR-007 §1).
 *
 * When a handler, Edge entrypoint, cron, queue job or startup effect is
 * removed or renamed, its identifier is recorded here instead of silently
 * disappearing. The catalogue generator refuses to drop an unrecorded
 * identifier and refuses to reuse a recorded one, so a profile can never
 * enable a different operation under an old name.
 */
export const RETIRED_OPERATION_IDS: readonly string[] = [];
