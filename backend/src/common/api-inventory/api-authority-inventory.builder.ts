import {
  API_AUTHORITY_HTTP_METHODS,
  type ApiAuthorityFact,
  type ApiAuthorityHttpMethod,
  type ApiAuthorityInventoryEntry,
  type ApiAuthorityInventoryEvidence,
  type ApiAuthorityInventoryMismatch,
  type ApiAuthorityOpenApiDocument,
} from './api-authority-inventory.types';

export const apiAuthorityOperationKey = (
  method: string,
  path: string,
): string => `${method.toUpperCase()} ${path}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** Schema names referenced anywhere inside one operation, sorted and unique. */
function dtoNames(operation: Record<string, unknown>): string[] {
  const names = new Set<string>();
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!isRecord(node)) return;
    for (const [key, value] of Object.entries(node)) {
      if (key === '$ref' && typeof value === 'string') {
        const match = /^#\/components\/schemas\/(.+)$/.exec(value);
        if (match) names.add(match[1]);
      } else walk(value);
    }
  };
  walk(operation);
  return [...names].sort();
}

const notCurrent = (
  reason: ApiAuthorityFact['reason'],
  binding: string | null = null,
): ApiAuthorityFact => ({
  current: false,
  reason,
  artifact_binding: binding,
});

function behaviorFact(
  key: string,
  evidence: ApiAuthorityInventoryEvidence,
): ApiAuthorityFact {
  if (evidence.handler_contract_violations.includes(key)) {
    return notCurrent('HANDLER_CONTRACT_VIOLATION');
  }
  const records = evidence.behavior.filter((r) => r.operation_key === key);
  if (records.length === 0) return notCurrent('NO_EVIDENCE');
  // Any failing record for the key wins over a passing one: fail closed.
  const failing = records.find((r) => !r.passed);
  if (failing) return notCurrent('EVIDENCE_FAILED', failing.artifact_digest);
  const stale = records.find(
    (r) => r.artifact_digest !== evidence.artifact_digest,
  );
  if (stale) {
    return notCurrent(
      'EVIDENCE_BOUND_TO_OTHER_ARTIFACT',
      stale.artifact_digest,
    );
  }
  return {
    current: true,
    reason: 'CURRENT',
    artifact_binding: evidence.artifact_digest,
  };
}

function releaseFact(
  key: string,
  evidence: ApiAuthorityInventoryEvidence,
  behavior: ApiAuthorityFact,
): ApiAuthorityFact {
  if (evidence.handler_contract_violations.includes(key)) {
    return notCurrent('HANDLER_CONTRACT_VIOLATION');
  }
  // Completion needs the whole chain; behaviour evidence is its first link.
  if (!behavior.current) return notCurrent('BEHAVIOR_NOT_CURRENT');
  const records = evidence.release.filter((r) => r.operation_key === key);
  if (records.length === 0) return notCurrent('NO_EVIDENCE');
  const incomplete = records.find((r) => !r.chain_complete);
  if (incomplete) {
    return notCurrent('CHAIN_INCOMPLETE', incomplete.artifact_digest);
  }
  const stale = records.find(
    (r) => r.artifact_digest !== evidence.artifact_digest,
  );
  if (stale) {
    return notCurrent(
      'EVIDENCE_BOUND_TO_OTHER_ARTIFACT',
      stale.artifact_digest,
    );
  }
  return {
    current: true,
    reason: 'CURRENT',
    artifact_binding: evidence.artifact_digest,
  };
}

/** FR-001/FR-002: one entry per OpenAPI operation, sorted by operation key. */
export function buildApiAuthorityInventory(
  document: ApiAuthorityOpenApiDocument,
  evidence: ApiAuthorityInventoryEvidence,
): ApiAuthorityInventoryEntry[] {
  const entries: ApiAuthorityInventoryEntry[] = [];
  for (const [path, item] of Object.entries(document.paths ?? {})) {
    if (!isRecord(item)) continue;
    for (const method of API_AUTHORITY_HTTP_METHODS) {
      const operation = item[method];
      if (!isRecord(operation)) continue;
      const key = apiAuthorityOperationKey(method, path);
      const behavior = behaviorFact(key, evidence);
      entries.push({
        operation_key: key,
        method: method.toUpperCase() as Uppercase<ApiAuthorityHttpMethod>,
        path,
        operation_id:
          typeof operation.operationId === 'string'
            ? operation.operationId
            : null,
        dto_names: dtoNames(operation),
        // Presence in the generated document is the only thing OpenAPI proves.
        schema_present: {
          current: true,
          reason: 'CURRENT',
          artifact_binding: evidence.artifact_digest,
        },
        behavior_evidence_current: behavior,
        release_evidence_current: releaseFact(key, evidence, behavior),
      });
    }
  }
  return entries.sort((a, b) => a.operation_key.localeCompare(b.operation_key));
}

/** Reports a swagger/controller mismatch instead of silently merging the two. */
export function diffApiAuthorityInventory(
  entries: readonly ApiAuthorityInventoryEntry[],
  controllerRouteKeys: readonly string[],
): ApiAuthorityInventoryMismatch[] {
  const inSchema = new Set(entries.map((e) => e.operation_key));
  const inCode = new Set(controllerRouteKeys);
  const mismatches: ApiAuthorityInventoryMismatch[] = [];
  for (const key of inSchema) {
    if (!inCode.has(key)) {
      mismatches.push({
        operation_key: key,
        kind: 'IN_OPENAPI_NOT_IN_CONTROLLER_GRAPH',
      });
    }
  }
  for (const key of inCode) {
    if (!inSchema.has(key)) {
      mismatches.push({
        operation_key: key,
        kind: 'IN_CONTROLLER_GRAPH_NOT_IN_OPENAPI',
      });
    }
  }
  return mismatches.sort((a, b) =>
    a.operation_key.localeCompare(b.operation_key),
  );
}
