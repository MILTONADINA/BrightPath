/**
 * FR-005 pure, fail-closed portal session-mode selector (ADR-005, CLAUDE.md
 * rule 3).
 *
 * - `bff` is the only mode a production build can resolve to.
 * - `supabase-direct` is the documented transitional, dev/test-only path in
 *   which the browser holds a supabase-js provider session (a release blocker,
 *   never a production fallback). It needs BOTH a non-production build whose
 *   mode is exactly `development` or `test` AND the exact opt-in value.
 * - Any missing, unknown, mistyped or ambiguous input resolves to `bff`. The
 *   selector never falls back to the provider SDK.
 */

export type PortalSessionMode = 'bff' | 'supabase-direct';

/** Exact opt-in value for the transitional path. Anything else means BFF. */
export const SUPABASE_DIRECT_TRANSITIONAL_OPT_IN = 'supabase-direct-transitional' as const;

/** Build modes in which the transitional path may be opted into. */
const TRANSITIONAL_BUILD_MODES: ReadonlySet<string> = new Set(['development', 'test']);

export interface PortalSessionModeInput {
  /** `import.meta.env.PROD`. Anything but the boolean `false` counts as production. */
  readonly productionBuild: unknown;
  /** `import.meta.env.MODE`. */
  readonly buildMode: unknown;
  /** `import.meta.env.VITE_PORTAL_SESSION_MODE`. */
  readonly requestedMode: unknown;
}

export function resolvePortalSessionMode(input: PortalSessionModeInput | null | undefined): PortalSessionMode {
  if (input === null || typeof input !== 'object') return 'bff';
  if (input.productionBuild !== false) return 'bff';
  if (typeof input.buildMode !== 'string' || !TRANSITIONAL_BUILD_MODES.has(input.buildMode)) return 'bff';
  if (input.requestedMode !== SUPABASE_DIRECT_TRANSITIONAL_OPT_IN) return 'bff';
  return 'supabase-direct';
}
