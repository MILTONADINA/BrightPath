// Shared request-contract normalization for the bulk-import edge functions.
//
// The portal wizard (apps/portal/src/components/import/bulk-import/
// useImportWizard/useImportWizard.ts) posts the envelope
//   { entityType, rows, idempotencyKey, mapping, isDryRun }
// while the original edge functions read { data, type, options }. That mismatch
// made the deployed functions see data=undefined / type=undefined and 400
// ("Missing required fields") on EVERY import — the whole students/staff wizard
// (including onboarding DataImportStep) was dead. Normalize here so both
// bulk-import-validate and bulk-import-execute speak the portal's language, with
// the legacy { data, type, options } shape still accepted as a fallback.
//
// The portal field mapping (importTypes.ts REQUIRED_FIELDS) also emits
// `full_name`, while the students table stores first_name/last_name and the
// profiles table stores full_name. resolvePersonName / resolveDisplayName bridge
// that so imported rows actually satisfy the column shape.

export type ImportType = "students" | "staff" | "parents" | "grades" | "fees";

const IMPORT_TYPES = new Set<ImportType>([
  "students",
  "staff",
  "parents",
  "grades",
  "fees",
]);

export interface ImportOptions {
  skip_duplicates?: boolean;
  update_existing?: boolean;
  dry_run?: boolean;
}

export interface NormalizedImport {
  type: ImportType | undefined;
  data: Record<string, unknown>[];
  options: ImportOptions;
  idempotencyKey: string | null;
  /** The portal's column->field map; part of the idempotency identity. */
  mapping?: Record<string, unknown>;
  contractError: string | null;
}

function optionalBoolean(
  owner: Record<string, unknown>,
  field: string,
): { value: boolean | undefined; error: string | null } {
  if (!(field in owner)) return { value: undefined, error: null };
  return typeof owner[field] === "boolean"
    ? { value: owner[field] as boolean, error: null }
    : { value: undefined, error: `${field} must be a boolean` };
}

/**
 * Normalize an incoming request body into the canonical { type, data, options,
 * idempotencyKey } shape. Prefers the portal envelope (entityType/rows/isDryRun)
 * and falls back to the legacy { type, data, options } shape so older callers
 * keep working.
 */
export function normalizeImportEnvelope(
  body: Record<string, unknown>,
): NormalizedImport {
  const candidateType = typeof body.entityType === "string"
    ? body.entityType
    : typeof body.type === "string"
    ? body.type
    : undefined;
  const type = candidateType && IMPORT_TYPES.has(candidateType as ImportType)
    ? candidateType as ImportType
    : undefined;

  const rawData = Array.isArray(body.rows)
    ? body.rows
    : Array.isArray(body.data)
    ? body.data
    : [];
  const data = rawData as Record<string, unknown>[];

  const rawOptionsRecord = body.options && typeof body.options === "object" &&
      !Array.isArray(body.options)
    ? body.options as Record<string, unknown>
    : {};
  const legacyDryRun = optionalBoolean(rawOptionsRecord, "dry_run");
  const portalDryRun = optionalBoolean(body, "isDryRun");
  const skipDuplicates = optionalBoolean(rawOptionsRecord, "skip_duplicates");
  const updateExisting = optionalBoolean(rawOptionsRecord, "update_existing");
  const contractError = legacyDryRun.error ?? portalDryRun.error ??
    skipDuplicates.error ?? updateExisting.error ??
    (legacyDryRun.value !== undefined && portalDryRun.value !== undefined &&
        legacyDryRun.value !== portalDryRun.value
      ? "dry_run and isDryRun must agree"
      : null);
  const options: ImportOptions = {
    ...(skipDuplicates.value === undefined
      ? {}
      : { skip_duplicates: skipDuplicates.value }),
    ...(updateExisting.value === undefined
      ? {}
      : { update_existing: updateExisting.value }),
    dry_run: legacyDryRun.value ?? portalDryRun.value ?? false,
  };

  const idempotencyKey =
    typeof body.idempotencyKey === "string" && body.idempotencyKey.length > 0
      ? body.idempotencyKey
      : null;

  // The portal sends `mapping` (its column->field map) and the envelope docs
  // above list it, but it was dropped here — so the idempotency key could not
  // include it and two imports of the same file under DIFFERENT mappings
  // collided. Surfaced now so buildIdempotencyKey can fold it in.
  const mapping = body.mapping && typeof body.mapping === "object" &&
      !Array.isArray(body.mapping)
    ? (body.mapping as Record<string, unknown>)
    : undefined;

  return { type, data, options, idempotencyKey, mapping, contractError };
}

/** Coerce a row value to a non-empty trimmed string, or null. */
function trimmed(value: unknown): string | null {
  if (typeof value === "string" && value.trim().length > 0) return value.trim();
  return null;
}

export interface PersonName {
  firstName: string | null;
  lastName: string;
}

/**
 * Resolve a row into separate first_name / last_name (the students table stores
 * them apart). Honours explicit first_name/last_name when present; otherwise
 * splits `full_name` (or `name`) on whitespace: first token -> firstName, the
 * remainder -> lastName. A mononym (single token) yields an empty lastName,
 * which the NOT-NULL VarChar column accepts.
 */
export function resolvePersonName(row: Record<string, unknown>): PersonName {
  const explicitFirst = trimmed(row.first_name);
  const explicitLast = trimmed(row.last_name);
  if (explicitFirst || explicitLast) {
    return { firstName: explicitFirst, lastName: explicitLast ?? "" };
  }
  const full = trimmed(row.full_name) ?? trimmed(row.name);
  if (!full) return { firstName: null, lastName: "" };
  const parts = full.split(/\s+/).filter(Boolean);
  const firstName = parts.shift() ?? null;
  return { firstName, lastName: parts.join(" ") };
}

/**
 * Resolve a single display name string for tables/profiles that store
 * `full_name`. Prefers an explicit full_name/name, else joins first/last.
 * Returns null when no name is supplied.
 */
export function resolveDisplayName(
  row: Record<string, unknown>,
): string | null {
  const full = trimmed(row.full_name) ?? trimmed(row.name);
  if (full) return full;
  const parts = [trimmed(row.first_name), trimmed(row.last_name)].filter(
    Boolean,
  );
  return parts.length > 0 ? parts.join(" ") : null;
}
