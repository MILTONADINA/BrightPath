/**
 * Feature 26 FR-024 / FR-025 (BP-OPS-READINESS-001).
 *
 * A release profile's operational readiness definition is machine-readable
 * and bound to the exact artifact. A local green build without signing,
 * domain, provider, legal and activation receipts is never labelled
 * release-ready; a configured hostname alone does not pass TLS/ownership.
 */

export interface CriticalJourney {
  id: string;
  sloLatencyP95Ms: number;
  sloAvailabilityPct: number;
  dashboard: string;
  alert: string;
  owner: string;
}

export interface ReadinessDefinition {
  profileId: string;
  artifactDigest: string;
  journeys: readonly CriticalJourney[];
  capacity: string;
  redaction: string;
  rtoMinutes: number | null;
  rpoMinutes: number | null;
  canaryProcedure: string;
  abortThresholds: string;
  rollbackProcedure: string;
  observationWindowHours: number;
}

export function readinessDefinitionDefects(d: ReadinessDefinition): string[] {
  const defects: string[] = [];
  if (!/^sha256:[0-9a-f]{64}$/.test(d.artifactDigest))
    defects.push('artifactDigest');
  if (d.journeys.length === 0) defects.push('journeys');
  for (const j of d.journeys) {
    if (!(j.sloLatencyP95Ms > 0))
      defects.push(`journey:${j.id}:sloLatencyP95Ms`);
    if (!(j.sloAvailabilityPct > 0 && j.sloAvailabilityPct <= 100)) {
      defects.push(`journey:${j.id}:sloAvailabilityPct`);
    }
    for (const k of ['dashboard', 'alert', 'owner'] as const) {
      if (!j[k]?.trim()) defects.push(`journey:${j.id}:${k}`);
    }
  }
  for (const k of [
    'capacity',
    'redaction',
    'canaryProcedure',
    'abortThresholds',
    'rollbackProcedure',
  ] as const) {
    if (!d[k]?.trim()) defects.push(k);
  }
  // O-81-3: no RTO/RPO statement until restore evidence exists; null is
  // honest, a guessed number is not checked here but must come from a drill.
  if (d.rtoMinutes !== null && !(d.rtoMinutes > 0)) defects.push('rtoMinutes');
  if (d.rpoMinutes !== null && !(d.rpoMinutes > 0)) defects.push('rpoMinutes');
  if (!(d.observationWindowHours > 0)) defects.push('observationWindowHours');
  return defects;
}

export const REQUIRED_RECEIPTS = [
  'SIGNING',
  'DOMAIN',
  'TLS_OWNERSHIP',
  'PROVIDER',
  'LEGAL',
  'ACTIVATION',
  'RESTORE',
] as const;
export type ReceiptKind = (typeof REQUIRED_RECEIPTS)[number];

export interface ReleaseReceipt {
  kind: ReceiptKind;
  artifactDigest: string;
  verified: boolean;
}

export type ReadinessLabel = 'RELEASE_READY' | 'NOT_RELEASE_READY';

/**
 * Label an artifact. Green tests are not an input: only receipts bound to the
 * same artifact digest count.
 */
export function readinessLabel(
  definition: ReadinessDefinition,
  receipts: readonly ReleaseReceipt[],
): { label: ReadinessLabel; missing: string[] } {
  const missing = readinessDefinitionDefects(definition).map(
    (d) => `definition:${d}`,
  );
  for (const kind of REQUIRED_RECEIPTS) {
    const ok = receipts.some(
      (r) =>
        r.kind === kind &&
        r.verified &&
        r.artifactDigest === definition.artifactDigest,
    );
    if (!ok) missing.push(`receipt:${kind}`);
  }
  return {
    label: missing.length === 0 ? 'RELEASE_READY' : 'NOT_RELEASE_READY',
    missing,
  };
}

/** A hostname that resolves/configures is not proof of TLS ownership. */
export function tlsOwnershipProved(evidence: {
  hostnameConfigured: boolean;
  certificateChainVerified: boolean;
  ownershipChallengePassed: boolean;
}): boolean {
  return evidence.certificateChainVerified && evidence.ownershipChallengePassed;
}
