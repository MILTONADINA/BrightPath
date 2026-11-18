import type { ApiAuthorityInventoryEntry } from './api-authority-inventory.types';

/**
 * Feature 51 FR-003: comparison of the inventory with the signed release
 * decision. A route present in code but absent from the decision is denied by
 * the release-admission boundary, never reported as available; missing or
 * contradictory metadata fails closed (BLUEPRINT 14.2, INV-AUTHZ-028).
 *
 * ADR-007 (the signed envelope) is Proposed, so the default verifier accepts
 * no signature: every route is DENIED_NO_SIGNED_DECISION until a real verifier
 * is injected by an accepted decision. Public metadata is not authority.
 */

export interface ApiAuthorityReleaseDecisionPayload {
  decision_id: string;
  artifact_digest: string;
  admitted_operation_keys: string[];
  denied_operation_keys: string[];
}

export interface ApiAuthoritySignedReleaseDecision {
  payload: ApiAuthorityReleaseDecisionPayload;
  signature: string;
}

export type ApiAuthorityReleaseDecisionVerifier = (
  payload: ApiAuthorityReleaseDecisionPayload,
  signature: string,
) => boolean;

/** ADR-007 is not accepted: no signature can verify. */
export const apiAuthorityRejectAllVerifier: ApiAuthorityReleaseDecisionVerifier =
  () => false;

export type ApiAuthorityAdmission =
  | 'ADMITTED_BY_SIGNED_RELEASE_DECISION'
  | 'DENIED_NO_SIGNED_DECISION'
  | 'DENIED_DECISION_ARTIFACT_MISMATCH'
  | 'DENIED_NOT_IN_RELEASE_DECISION'
  | 'DENIED_MISSING_METADATA'
  | 'DENIED_CONTRADICTORY_METADATA';

export interface ApiAuthorityAdmissionEntry {
  operation_key: string;
  admission: ApiAuthorityAdmission;
}

export type ApiAuthorityDecisionFindingKind =
  | 'ADMITTED_BUT_ABSENT_FROM_INVENTORY'
  | 'ADMITTED_AND_DENIED'
  | 'DUPLICATE_OPERATION_ID';

export interface ApiAuthorityDecisionFinding {
  operation_key: string;
  kind: ApiAuthorityDecisionFindingKind;
}

export interface ApiAuthorityAdmissionComparison {
  admissions: ApiAuthorityAdmissionEntry[];
  findings: ApiAuthorityDecisionFinding[];
}

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

function verifiedPayload(
  signed: ApiAuthoritySignedReleaseDecision | null,
  verifier: ApiAuthorityReleaseDecisionVerifier,
): ApiAuthorityReleaseDecisionPayload | null {
  const payload = signed?.payload;
  if (!signed || !payload) return null;
  if (
    typeof payload.decision_id !== 'string' ||
    typeof payload.artifact_digest !== 'string' ||
    !isStringArray(payload.admitted_operation_keys) ||
    !isStringArray(payload.denied_operation_keys) ||
    typeof signed.signature !== 'string'
  ) {
    return null;
  }
  try {
    return verifier(payload, signed.signature) === true ? payload : null;
  } catch {
    return null;
  }
}

function duplicateOperationIds(
  entries: readonly ApiAuthorityInventoryEntry[],
): Set<string> {
  const byId = new Map<string, string[]>();
  for (const entry of entries) {
    if (entry.operation_id === null) continue;
    byId.set(entry.operation_id, [
      ...(byId.get(entry.operation_id) ?? []),
      entry.operation_key,
    ]);
  }
  const duplicated = new Set<string>();
  for (const keys of byId.values()) {
    if (keys.length > 1) keys.forEach((key) => duplicated.add(key));
  }
  return duplicated;
}

export function compareApiAuthorityReleaseDecision(
  entries: readonly ApiAuthorityInventoryEntry[],
  artifactDigest: string,
  signed: ApiAuthoritySignedReleaseDecision | null,
  verifier: ApiAuthorityReleaseDecisionVerifier = apiAuthorityRejectAllVerifier,
): ApiAuthorityAdmissionComparison {
  const payload = verifiedPayload(signed, verifier);
  const admitted = new Set(payload?.admitted_operation_keys ?? []);
  const denied = new Set(payload?.denied_operation_keys ?? []);
  const duplicates = duplicateOperationIds(entries);
  const known = new Set(entries.map((e) => e.operation_key));
  const findings: ApiAuthorityDecisionFinding[] = [];

  for (const key of duplicates) {
    findings.push({ operation_key: key, kind: 'DUPLICATE_OPERATION_ID' });
  }
  for (const key of admitted) {
    if (!known.has(key)) {
      findings.push({
        operation_key: key,
        kind: 'ADMITTED_BUT_ABSENT_FROM_INVENTORY',
      });
    }
    if (denied.has(key)) {
      findings.push({ operation_key: key, kind: 'ADMITTED_AND_DENIED' });
    }
  }

  const admissions = entries.map((entry): ApiAuthorityAdmissionEntry => {
    const key = entry.operation_key;
    const verdict = (admission: ApiAuthorityAdmission) => ({
      operation_key: key,
      admission,
    });
    if (entry.operation_id === null) return verdict('DENIED_MISSING_METADATA');
    if (duplicates.has(key)) return verdict('DENIED_CONTRADICTORY_METADATA');
    if (!payload) return verdict('DENIED_NO_SIGNED_DECISION');
    if (payload.artifact_digest !== artifactDigest) {
      return verdict('DENIED_DECISION_ARTIFACT_MISMATCH');
    }
    if (admitted.has(key) && denied.has(key)) {
      return verdict('DENIED_CONTRADICTORY_METADATA');
    }
    if (!admitted.has(key)) return verdict('DENIED_NOT_IN_RELEASE_DECISION');
    return verdict('ADMITTED_BY_SIGNED_RELEASE_DECISION');
  });
  findings.sort((a, b) => a.operation_key.localeCompare(b.operation_key));
  return { admissions, findings };
}
