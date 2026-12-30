/**
 * Feature 26 FR-019 (BP-LEGAL-001).
 *
 * A versioned jurisdiction and data-class matrix entry names every legal
 * fact a capability depends on. No field has a default: counsel sets every
 * value (LB-08), so an incomplete, unapproved or not-yet-effective entry
 * resolves to nothing and the dependent processing is refused.
 */

export interface JurisdictionMatrixEntry {
  jurisdiction: string;
  dataClass: string;
  version: number;
  lawfulPurpose: string;
  controllerRole: string;
  processorRole: string;
  /** Consent or other lawful basis. */
  basis: string;
  minimumFields: readonly string[];
  residency: string;
  transfer: string;
  rightsHandling: {
    access: string;
    export: string;
    correction: string;
    objection: string;
    erasure: string;
  };
  retention: string;
  legalHold: string;
  backupTreatment: string;
  incidentDeadline: string;
  approver: string;
  effectiveFrom: Date;
  effectiveUntil: Date | null;
}

const REQUIRED_TEXT: (keyof JurisdictionMatrixEntry)[] = [
  'jurisdiction',
  'dataClass',
  'lawfulPurpose',
  'controllerRole',
  'processorRole',
  'basis',
  'residency',
  'transfer',
  'retention',
  'legalHold',
  'backupTreatment',
  'incidentDeadline',
  'approver',
];

/** Names of the fields that are missing or blank; empty when complete. */
export function missingMatrixFields(e: JurisdictionMatrixEntry): string[] {
  const missing: string[] = REQUIRED_TEXT.filter((k) => {
    const v = e[k];
    return typeof v !== 'string' || v.trim() === '';
  }).map(String);
  for (const [k, v] of Object.entries(e.rightsHandling ?? {})) {
    if (typeof v !== 'string' || v.trim() === '')
      missing.push(`rightsHandling.${k}`);
  }
  if (!e.rightsHandling) missing.push('rightsHandling');
  if (!Array.isArray(e.minimumFields) || e.minimumFields.length === 0) {
    missing.push('minimumFields');
  }
  if (!Number.isInteger(e.version) || e.version < 1) missing.push('version');
  if (!(e.effectiveFrom instanceof Date)) missing.push('effectiveFrom');
  return missing;
}

/**
 * Resolve the effective entry for (jurisdiction, dataClass) at `at`: the
 * highest complete version whose effective window contains `at`. Null means
 * the processing is not lawful-by-evidence and must be refused.
 */
export function resolveMatrixEntry(
  entries: readonly JurisdictionMatrixEntry[],
  jurisdiction: string,
  dataClass: string,
  at: Date,
): JurisdictionMatrixEntry | null {
  const t = at.getTime();
  const candidates = entries
    .filter((e) => e.jurisdiction === jurisdiction && e.dataClass === dataClass)
    .filter((e) => missingMatrixFields(e).length === 0)
    .filter(
      (e) =>
        e.effectiveFrom.getTime() <= t &&
        (e.effectiveUntil === null || e.effectiveUntil.getTime() > t),
    )
    .sort((a, b) => b.version - a.version);
  if (candidates.length === 0) return null;
  if (
    candidates.length > 1 &&
    candidates[0].version === candidates[1].version
  ) {
    return null; // two effective entries with the same version contradict
  }
  return candidates[0];
}
