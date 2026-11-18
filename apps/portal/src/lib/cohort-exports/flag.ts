/**
 * BPB-API-COHORT-EXPORT feature flag. OFF by default: no release profile enables
 * exports in V1 (OWNER-EXPORT-001 Option A; spec Screen Requirements "None is shown in
 * V1"). The build gate is the existing featureFlags env override
 * `VITE_FF_COHORT_EXPORTS`; only the exact string "true" opens it. When the gate is
 * closed routes are not registered, components render nothing and hooks issue no
 * request (not even the flag lookup). Opening the gate never grants a capability: the
 * backend still refuses every export operation until a profile admits it.
 */

export const COHORT_EXPORTS_FLAG_KEY = 'cohort-exports' as const;

export function cohortExportsBuildEnabled(): boolean {
  const value: unknown = import.meta.env.VITE_FF_COHORT_EXPORTS;
  return value === 'true' || value === true;
}
