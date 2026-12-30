/**
 * Feature 26 FR-006 (BP-BLUEPRINT-0011-001).
 *
 * A query that carries no tenant/school predicate is legal only when its
 * operation is registered in a closed catalogue class with independent
 * authorization and server-derived scope. An unclassified global query
 * refuses. Registration is code-reviewed: there is no runtime write path.
 */
import { DomainException, ErrorCode } from '../errors';

export enum GlobalQueryClass {
  /** Public, unauthenticated reference data (no tenant rows). */
  PUBLIC = 'PUBLIC',
  /** Tenant provisioning saga steps, server-derived target tenant. */
  PROVISIONING = 'PROVISIONING',
  /** Cross-tenant platform control plane (operator, independently reviewed). */
  CONTROL_PLANE = 'CONTROL_PLANE',
}

export interface GlobalQueryRegistration {
  operationId: string;
  queryClass: GlobalQueryClass;
  /** Name of the guard/check providing independent authorization. */
  authorization: string;
  /** How scope is derived on the server (never from the caller). */
  scopeDerivation: string;
}

export class GlobalQueryCatalogue {
  private readonly entries = new Map<string, GlobalQueryRegistration>();

  constructor(registrations: readonly GlobalQueryRegistration[]) {
    for (const r of registrations) {
      if (!Object.values(GlobalQueryClass).includes(r.queryClass)) {
        throw new Error(`Unknown global query class for ${r.operationId}`);
      }
      if (!r.authorization || !r.scopeDerivation) {
        throw new Error(
          `Global query ${r.operationId} needs independent authorization and server-derived scope`,
        );
      }
      if (this.entries.has(r.operationId)) {
        throw new Error(`Duplicate global query registration ${r.operationId}`);
      }
      this.entries.set(r.operationId, Object.freeze({ ...r }));
    }
  }

  classify(operationId: string): GlobalQueryRegistration | null {
    return this.entries.get(operationId) ?? null;
  }

  /** Refuse an unclassified (or mis-classed) global query before it runs. */
  assertClassified(
    operationId: string,
    expected?: GlobalQueryClass,
  ): GlobalQueryRegistration {
    const entry = this.classify(operationId);
    if (!entry || (expected && entry.queryClass !== expected)) {
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'Unscoped query refused: operation is not in a global catalogue class',
      );
    }
    return entry;
  }
}

/**
 * Closed registry. Adding an entry is a reviewed code change.
 *
 * audit.search.control_plane: the platform-operator branch of
 * buildAuditSearchWhere (audit/audit-search.service.ts). Authorization is the
 * operator flag of the authenticated caller (LB-06-F09); scope is the closed
 * CONTROL_PLANE_AUDIT_RESOURCE_TYPES allowlist (audit/audit-search.constants.ts),
 * never a caller-supplied tenant.
 */
export const AUDIT_SEARCH_CONTROL_PLANE_OPERATION =
  'audit.search.control_plane';

export const GLOBAL_QUERY_CATALOGUE = new GlobalQueryCatalogue([
  {
    operationId: AUDIT_SEARCH_CONTROL_PLANE_OPERATION,
    queryClass: GlobalQueryClass.CONTROL_PLANE,
    authorization: 'AuditSearchCaller.operator (LB-06-F09 platform operator)',
    scopeDerivation:
      'CONTROL_PLANE_AUDIT_RESOURCE_TYPES allowlist (audit-search.constants.ts)',
  },
]);
