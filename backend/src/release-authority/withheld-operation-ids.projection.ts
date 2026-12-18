/**
 * CTO ruling 2026-12-18 (INV-AUTHZ-190): the release catalogue is the ONE
 * place that holds an operation back from every release (its `deny_only`
 * entries in release-catalogue.entries.ts). This module is that set's
 * byte-measured projection for the manifest verifier (TCB component
 * MANIFEST_VERIFIER), which by ADR-007 section 7 never loads the catalogue
 * entries themselves. It decides nothing of its own: the INV-AUTHZ-190 class
 * test fails unless it equals the catalogue's withheld set exactly, both ways.
 * A signed profile manifest that enables one of these ids is refused at
 * admission, and so at boot, with OPERATION_WITHHELD.
 */
export const WITHHELD_OPERATION_IDS: readonly string[] = Object.freeze([
  'backend:GET /api/v1/privacy/rights-cases/:id',
  'backend:GET /api/v1/release-control/receipts',
  'backend:GET /api/v1/settings/locale-policy',
  'backend:POST /api/v1/privacy/rights-cases',
  'backend:POST /api/v1/privacy/rights-cases/:id/erasure-plan',
  'backend:POST /api/v1/privacy/rights-cases/:id/erasure-plan/execute',
  'backend:POST /api/v1/release-control/activations',
  'backend:POST /api/v1/release-control/admissions',
  'backend:POST /api/v1/release-control/emergency-disable',
  'backend:POST /api/v1/release-control/rollbacks',
]);

const WITHHELD: ReadonlySet<string> = new Set(WITHHELD_OPERATION_IDS);

/** One OPERATION_WITHHELD finding per enabled operation the catalogue withholds. */
export function withheldOperationFindings(enabled: Iterable<string>): string[] {
  const findings: string[] = [];
  for (const op of enabled)
    if (WITHHELD.has(op)) findings.push(`OPERATION_WITHHELD:${op}`);
  return findings;
}
