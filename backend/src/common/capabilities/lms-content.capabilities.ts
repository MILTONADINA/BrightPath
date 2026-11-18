/**
 * BPB-LMS-CONTENT capabilities (US-66.1, FR-001, FR-002).
 *
 * Each LMS capability is its own operation group: holding or enabling one never
 * implies another. Enablement comes ONLY from the `lms_capability_profile`
 * projection of the admitted release profile; an institution taxonomy never
 * appears in this module, so it cannot enable anything. Grants are
 * deny-by-default (OWNER-GRANT-001 undecided): a capability with no enabled
 * profile row is disabled.
 */
export const LMS_CAPABILITIES = [
  'materials',
  'assessment',
  'discussion',
  'analytics',
  'provider',
  'offline',
] as const;

export type LmsCapability = (typeof LMS_CAPABILITIES)[number];

export function isLmsCapability(value: unknown): value is LmsCapability {
  return (
    typeof value === 'string' &&
    (LMS_CAPABILITIES as readonly string[]).includes(value)
  );
}

/** Metadata key written by @RequireLmsCapability and read by LmsCapabilityGuard. */
export const LMS_CAPABILITY_METADATA_KEY = 'lms:capability';

/** Row shape of the lms_capability_profile projection (only what the verdict needs). */
export interface LmsCapabilityProfileRow {
  capability: string;
  enabled: boolean;
  outcome_id: string;
}

/**
 * The capabilities a set of projection rows enables. A row enables its named
 * capability only when it is enabled AND names a selected online-learning
 * outcome (FR-002); unknown capability names enable nothing.
 */
export function enabledLmsCapabilities(
  rows: readonly LmsCapabilityProfileRow[],
): LmsCapability[] {
  const enabled = new Set<LmsCapability>();
  for (const row of rows) {
    if (
      row.enabled === true &&
      row.outcome_id.trim() !== '' &&
      isLmsCapability(row.capability)
    ) {
      enabled.add(row.capability);
    }
  }
  return LMS_CAPABILITIES.filter((capability) => enabled.has(capability));
}
