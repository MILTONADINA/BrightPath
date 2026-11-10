/**
 * Feature 51 FR-002 / US-51.1: the HTTP inventory keeps three facts separate.
 *
 * - schema_present: the route is declared in the generated OpenAPI document.
 * - behavior_evidence_current: a passing, artifact-bound operation test exists.
 * - release_evidence_current: the full outcome-to-recovery chain (Feature 55)
 *   is evidenced for the current artifact.
 *
 * Neither of the last two is ever inferred from the first. An entry carries no
 * field that reads as "works", "approved" or "released".
 */

export const API_AUTHORITY_HTTP_METHODS = [
  'get',
  'put',
  'post',
  'delete',
  'options',
  'head',
  'patch',
] as const;

export type ApiAuthorityHttpMethod =
  (typeof API_AUTHORITY_HTTP_METHODS)[number];

/** Why a fact is not current. Absent evidence is never read as passing. */
export type ApiAuthorityFactReason =
  | 'CURRENT'
  | 'NO_EVIDENCE'
  | 'EVIDENCE_FAILED'
  | 'EVIDENCE_BOUND_TO_OTHER_ARTIFACT'
  | 'HANDLER_CONTRACT_VIOLATION'
  | 'CHAIN_INCOMPLETE'
  | 'BEHAVIOR_NOT_CURRENT';

export interface ApiAuthorityFact {
  current: boolean;
  reason: ApiAuthorityFactReason;
  /** Digest of the artifact the evidence is bound to; null without evidence. */
  artifact_binding: string | null;
}

export interface ApiAuthorityInventoryEntry {
  operation_key: string;
  method: Uppercase<ApiAuthorityHttpMethod>;
  path: string;
  operation_id: string | null;
  dto_names: string[];
  schema_present: ApiAuthorityFact;
  behavior_evidence_current: ApiAuthorityFact;
  release_evidence_current: ApiAuthorityFact;
}

/** A passing operation test, bound to the artifact digest it ran against. */
export interface ApiAuthorityBehaviorEvidence {
  operation_key: string;
  passed: boolean;
  artifact_digest: string;
}

/** The outcome-to-recovery chain for one operation (Feature 55). */
export interface ApiAuthorityReleaseEvidence {
  operation_key: string;
  chain_complete: boolean;
  artifact_digest: string;
}

export interface ApiAuthorityInventoryEvidence {
  /** Digest of the artifact being inventoried; evidence for another digest is stale. */
  artifact_digest: string;
  behavior: readonly ApiAuthorityBehaviorEvidence[];
  release: readonly ApiAuthorityReleaseEvidence[];
  /** Operation keys whose handler was found to violate its declared contract. */
  handler_contract_violations: readonly string[];
}

export type ApiAuthorityMismatchKind =
  'IN_OPENAPI_NOT_IN_CONTROLLER_GRAPH' | 'IN_CONTROLLER_GRAPH_NOT_IN_OPENAPI';

export interface ApiAuthorityInventoryMismatch {
  operation_key: string;
  kind: ApiAuthorityMismatchKind;
}

export interface ApiAuthorityOpenApiDocument {
  paths?: Record<string, Record<string, unknown> | undefined>;
}
