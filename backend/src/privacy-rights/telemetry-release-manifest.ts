/**
 * Feature 83 - telemetry inventories of this release (code-reviewed manifest).
 *
 * Telemetry control is the release manifest plus environment keys, never an
 * HTTP route (feature 83 API table). Decision O-74-2 (LB-26 Option A) names
 * the target: Vercel runtime logs/metrics, scrubbed backend error reports only
 * after the seeded-canary test, no portal telemetry, no analytics or replay.
 *
 * No row is APPROVED here: approval needs an owner receipt (PROFILE-R1 /
 * OWNER-TELEMETRY-001), which does not exist yet. Recording one is an owner
 * act: set status APPROVED and approvalReceiptRef in the same reviewed change.
 * Retention references stay null until counsel's matrix (LB-08-RETENTION).
 */
import { TelemetryInventory } from './telemetry-inventory.helper';

export const TELEMETRY_RELEASE_MANIFEST: readonly TelemetryInventory[] = [
  {
    kind: 'OPERATIONAL',
    version: 1,
    status: 'DRAFT',
    approvalReceiptRef: null,
    purpose: 'Detect, contain and recover enabled critical journeys',
    lawfulBasis: null,
    approvedFields: ['operation', 'outcome_code', 'duration_ms', 'release_sha'],
    retentionPolicyRef: null,
    provider: 'vercel-runtime-logs',
    residency: null,
    killSwitchKey: 'VERCEL',
    owner: null,
  },
  {
    kind: 'CRASH',
    version: 1,
    status: 'DRAFT',
    approvalReceiptRef: null,
    purpose: 'Scrubbed backend error reports (BP-CRASH-EVENT-001)',
    lawfulBasis: null,
    approvedFields: [
      'exceptionClass',
      'frames',
      'routeTemplate',
      'releaseSha',
      'opaqueIds',
    ],
    retentionPolicyRef: null,
    provider: 'sentry',
    residency: null,
    killSwitchKey: 'SENTRY_DSN',
    owner: null,
  },
  // ANALYTICS and REPLAY: deliberately absent (list C, disabled; O-83-3).
];

/** Provider key NAMES present in an environment; values are never read here. */
export function presentTelemetryKeys(
  env: Readonly<Record<string, string | undefined>>,
): ReadonlySet<string> {
  const keys = new Set<string>();
  for (const inv of TELEMETRY_RELEASE_MANIFEST) {
    const v = env[inv.killSwitchKey];
    if (typeof v === 'string' && v.length > 0) keys.add(inv.killSwitchKey);
  }
  return keys;
}
