/**
 * Institution-level policy — parsing, save payload, and honest console copy.
 *
 * INV-TRUTH-003. The platform console persists `institution_levels_enabled`,
 * but NOTHING on any signup / tenant-creation path consults it:
 *   - the onboarding forms are PUBLIC routes
 *     (`/onboarding/standalone/school`, `/onboarding/group/schools`) that
 *     hardcode their own level lists,
 *   - `GET /platform/settings/:key` is `@Roles(PLATFORM_ADMIN)` and
 *     tenant-scoped, so a signing-up tenant admin cannot read it at all,
 *   - `useTenants().createTenant` does not even forward `institution_level`
 *     (it is not on the CreateTenantDto whitelist).
 *
 * The portal therefore MUST NOT claim the setting gates anything. Enforcement
 * is believed ONLY when the server states it — `enforcement.signup === true` —
 * mirroring the `enforcement.session_policy` contract that session settings
 * already use. Absent that statement the console says, in the UI and in the
 * save toast, exactly what happened: a preference was recorded, nothing was
 * gated.
 */

/** Settings key the platform console reads/writes. */
export const INSTITUTION_LEVELS_SETTING_KEY = "institution_levels_enabled";

/** Per-level enable flags, keyed by level id (`primary`, `tvet`, …). */
export type InstitutionLevelMap = Record<string, boolean>;

/**
 * Forward-compatible stored shape. The server may wrap the level map with an
 * `enforcement` block once tenant creation actually honours the policy.
 */
export interface InstitutionLevelsEnvelope {
  levels: InstitutionLevelMap;
  enforcement?: { signup?: boolean; notes?: string[] };
}

/** Anything the settings endpoint may hand back for this key. */
export type StoredInstitutionLevels =
  | InstitutionLevelMap
  | InstitutionLevelsEnvelope
  | null
  | undefined;

/** Every level ships enabled until a platform admin says otherwise. */
export const DEFAULT_INSTITUTION_LEVELS: InstitutionLevelMap = {
  primary: true,
  secondary: true,
  tertiary: true,
  tvet: true,
};

export interface InstitutionLevelPolicy {
  /** Effective per-level flags (defaults merged under the stored value). */
  levels: InstitutionLevelMap;
  /** TRUE only when the server asserts signup is gated by this setting. */
  signupEnforced: boolean;
  /** Server-supplied explanations of what is / is not enforced. */
  notes: string[];
}

function isEnvelope(
  value: NonNullable<StoredInstitutionLevels>,
): value is InstitutionLevelsEnvelope {
  const levels = (value as InstitutionLevelsEnvelope).levels;
  return typeof levels === "object" && levels !== null && !Array.isArray(levels);
}

/**
 * Read the stored value without inventing enforcement. A legacy flat map (what
 * every existing tenant has stored) carries no enforcement statement, so it
 * parses as NOT enforced.
 */
export function parseInstitutionLevelsSetting(
  raw: StoredInstitutionLevels,
): InstitutionLevelPolicy {
  if (!raw || typeof raw !== "object") {
    return { levels: { ...DEFAULT_INSTITUTION_LEVELS }, signupEnforced: false, notes: [] };
  }

  if (isEnvelope(raw)) {
    return {
      levels: { ...DEFAULT_INSTITUTION_LEVELS, ...raw.levels },
      signupEnforced: raw.enforcement?.signup === true,
      notes: Array.isArray(raw.enforcement?.notes) ? raw.enforcement!.notes! : [],
    };
  }

  return {
    levels: { ...DEFAULT_INSTITUTION_LEVELS, ...(raw as InstitutionLevelMap) },
    signupEnforced: false,
    notes: [],
  };
}

/**
 * Build the value to persist for a single toggle, preserving the stored shape:
 * a flat map stays flat, an envelope keeps its `enforcement` block (the portal
 * must never overwrite a server-owned enforcement statement).
 */
export function buildInstitutionLevelSavePayload(
  raw: StoredInstitutionLevels,
  levelKey: string,
  enabled: boolean,
): InstitutionLevelMap | InstitutionLevelsEnvelope {
  const { levels } = parseInstitutionLevelsSetting(raw);
  const nextLevels: InstitutionLevelMap = { ...levels, [levelKey]: enabled };

  if (raw && typeof raw === "object" && isEnvelope(raw)) {
    return { ...raw, levels: nextLevels };
  }
  return nextLevels;
}

/**
 * Toast copy for a completed save. When nothing enforces the setting the toast
 * reports the recorded preference and states plainly that signup is unchanged —
 * it must never assert "new tenants cannot select X".
 */
export function describeInstitutionLevelToggle(
  levelName: string,
  enabled: boolean,
  signupEnforced: boolean,
): { title: string; description: string } {
  if (signupEnforced) {
    return {
      title: `${levelName} ${enabled ? "enabled" : "disabled"}`,
      description: `New tenants ${enabled ? "can now" : "cannot"} select ${levelName} as their institution type.`,
    };
  }
  return {
    title: `${levelName} recorded as ${enabled ? "enabled" : "disabled"}`,
    description: `Preference saved. Signup and tenant creation are not gated by this setting yet — new tenants can still select ${levelName}.`,
  };
}

/** Banner text shown whenever the server has not asserted enforcement. */
export const INSTITUTION_LEVELS_NOT_ENFORCED_NOTICE =
  "Recorded preference only — not enforced at signup. Turning a level off here " +
  "is stored for this platform, but the signup and tenant-creation forms still " +
  "offer every level below. Enforcement arrives when the tenant-creation API " +
  "reads this setting.";

/** Card copy, conditional on whether enforcement is real. */
export function institutionLevelsCardCopy(signupEnforced: boolean): string {
  return signupEnforced
    ? "Toggle institution levels on or off. Disabled levels will not appear in signup. Existing tenants are not affected."
    : "Toggle institution levels on or off to record platform preference. Disabled levels are NOT yet hidden from signup. Existing tenants are not affected.";
}
