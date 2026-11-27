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
import type { AnalyticsEventInventoryEntry } from './analytics-event-policy.helper';

/**
 * Nest injection token for the inventories a runtime service evaluates. Absent
 * (the normal case) the service uses TELEMETRY_RELEASE_MANIFEST; specs inject
 * an approved fixture. Never bound to an HTTP-editable source.
 */
export const TELEMETRY_INVENTORIES = 'TELEMETRY_INVENTORIES';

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
  inventories: readonly TelemetryInventory[] = TELEMETRY_RELEASE_MANIFEST,
): ReadonlySet<string> {
  const keys = new Set<string>();
  for (const inv of inventories) {
    const v = env[inv.killSwitchKey];
    if (typeof v === 'string' && v.length > 0) keys.add(inv.killSwitchKey);
  }
  return keys;
}

/**
 * FR-004 / FR-006: the versioned product-analytics event inventory. EMPTY in
 * this release (BP-ANALYTICS-EVENT-001 is list C, disabled), so every event -
 * including every LMS activity event - is ANALYTICS.EVENT.NOT_INVENTORIED even
 * if an ANALYTICS inventory were approved. Adding an entry needs its purpose,
 * lawful basis, minimum fields, audience, retention row and kill switch.
 */
export const ANALYTICS_EVENT_INVENTORY: readonly AnalyticsEventInventoryEntry[] =
  [];
