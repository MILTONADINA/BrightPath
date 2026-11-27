import { createHash } from 'node:crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  GRANT_MANAGEMENT_OPERATION,
  type GrantScopeKind,
  PRINCIPAL_OPERATION_METADATA,
} from '../common/capabilities/principal-capabilities.capabilities';
import {
  decideAuthority,
  grantCoversOperation,
  isCompleteMetadata,
} from '../common/graph-principal-capabilities-policy-helper';
import {
  type DutyConflictRecord,
  type GrantRecord,
} from './principal-grant.store';

/**
 * Grant issue rules (FEATURE-30 FR-009..FR-011). The delegable set is derived
 * on the server from the grantor's own live grants; nothing the caller sends
 * can raise it.
 */

export interface GrantShape {
  scope_kind: GrantScopeKind;
  organization_id: string | null;
  operations: string[];
  purposes: string[];
  forbidden_purposes: string[];
  mfa_condition: 'NONE' | 'REQUIRED';
  delegable: boolean;
  effective_from: Date;
  effective_to: Date | null;
}

export interface DelegableOperation {
  operationId: string;
  scopeKind: GrantScopeKind;
  organizationId: string | null;
  forbiddenPurposes: string[];
  purposes: string[];
  effectiveTo: Date | null;
  mfaCondition: 'NONE' | 'REQUIRED';
  grantId: string;
}

export interface DelegableSet {
  canIssue: boolean;
  scopeKind: GrantScopeKind;
  organizationId: string | null;
  operations: DelegableOperation[];
  authorityStamp: string;
}

const sorted = (values: readonly string[]) => [...new Set(values)].sort();

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** Canonical JSON digest: key order and set order never change the digest. */
export function requestDigest(value: unknown): string {
  const canon = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(canon);
    if (v instanceof Date) return v.toISOString();
    if (v && typeof v === 'object') {
      return Object.keys(v as Record<string, unknown>)
        .sort()
        .reduce<Record<string, unknown>>((acc, k) => {
          acc[k] = canon((v as Record<string, unknown>)[k]);
          return acc;
        }, {});
    }
    return v ?? null;
  };
  return sha256(JSON.stringify(canon(value)));
}

/** Identity of an identical grant: same principal, scope, operations and conditions. */
export function grantKey(principalId: string, shape: GrantShape): string {
  return sha256(
    JSON.stringify([
      principalId,
      shape.scope_kind,
      shape.organization_id,
      sorted(shape.operations),
      sorted(shape.purposes),
      sorted(shape.forbidden_purposes),
      shape.mfa_condition,
    ]),
  );
}

/** Changes whenever any live grant of the grantor at this scope changes (stale-grantor fence). */
export function authorityStamp(grants: readonly GrantRecord[]): string {
  return sha256(
    sorted(grants.map((g) => `${g.id}:${g.version}:${g.status}`)).join('|'),
  );
}

export function refuse(code: ErrorCode, message: string): never {
  throw new DomainException(code, message);
}

/**
 * The exact operations the grantor may pass on at this scope, each with the
 * restrictions any re-grant must keep. Requires live issue authority at that scope.
 */
export function deriveDelegableSet(
  grantorGrants: readonly GrantRecord[],
  input: {
    tenantId: string;
    grantorId: string;
    scopeKind: GrantScopeKind;
    organizationId: string | null;
    at: Date;
    mfaVerified: boolean;
  },
): DelegableSet {
  const issue = decideAuthority(grantorGrants, {
    tenantId: input.tenantId,
    principalId: input.grantorId,
    organizationId: input.organizationId,
    operationId: GRANT_MANAGEMENT_OPERATION[input.scopeKind].issue,
    at: input.at,
    context: { path: 'request', mfaVerified: input.mfaVerified },
  });
  const base = {
    scopeKind: input.scopeKind,
    organizationId: input.organizationId,
    authorityStamp: authorityStamp(grantorGrants),
  };
  if (!issue.allowed) return { ...base, canIssue: false, operations: [] };
  const operations: DelegableOperation[] = [];
  for (const meta of Object.values(PRINCIPAL_OPERATION_METADATA)) {
    if (!isCompleteMetadata(meta) || !meta.delegable) continue;
    if (meta.scope !== input.scopeKind) continue;
    for (const grant of grantorGrants) {
      if (!grant.delegable) continue;
      const query = {
        tenantId: input.tenantId,
        principalId: input.grantorId,
        organizationId: input.organizationId,
        at: input.at,
      };
      if (!grantCoversOperation(grant, meta, query)) continue;
      operations.push({
        operationId: meta.operationId,
        scopeKind: input.scopeKind,
        organizationId: input.organizationId,
        forbiddenPurposes: sorted(grant.forbidden_purposes),
        purposes: sorted(grant.purposes),
        effectiveTo: grant.effective_to,
        mfaCondition: grant.mfa_condition,
        grantId: grant.id,
      });
    }
  }
  return { ...base, canIssue: true, operations };
}

/** True when one delegable source fully contains the requested operation grant. */
function sourceContains(
  source: DelegableOperation,
  shape: GrantShape,
): boolean {
  if (source.mfaCondition === 'REQUIRED' && shape.mfa_condition !== 'REQUIRED')
    return false;
  if (
    !source.forbiddenPurposes.every((p) => shape.forbidden_purposes.includes(p))
  ) {
    return false;
  }
  if (source.purposes.length > 0) {
    if (shape.purposes.length === 0) return false;
    if (!shape.purposes.every((p) => source.purposes.includes(p))) return false;
  }
  if (source.effectiveTo) {
    if (!shape.effective_to) return false;
    if (shape.effective_to.getTime() > source.effectiveTo.getTime())
      return false;
  }
  return true;
}

/** Refuses anything wider than the derived ceiling (FR-009, FR-010). */
export function assertWithinCeiling(
  delegable: DelegableSet,
  shape: GrantShape,
): void {
  if (!delegable.canIssue) {
    refuse(
      ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
      'No grant-issue authority at this scope',
    );
  }
  if (shape.effective_to && shape.effective_to <= shape.effective_from) {
    refuse(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'effective_to must be after effective_from',
    );
  }
  for (const operationId of shape.operations) {
    const sources = delegable.operations.filter(
      (o) => o.operationId === operationId,
    );
    if (!sources.some((s) => sourceContains(s, shape))) {
      refuse(
        ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
        'Requested access exceeds your delegation authority',
      );
    }
  }
}

/** Refuses a forbidden duty combination across the principal's live and requested operations. */
export function assertNoDutyConflict(
  conflicts: readonly DutyConflictRecord[],
  liveOperations: readonly string[],
  requested: readonly string[],
): void {
  const all = new Set([...liveOperations, ...requested]);
  for (const c of conflicts) {
    const touchesRequest =
      requested.includes(c.operation_a) || requested.includes(c.operation_b);
    if (touchesRequest && all.has(c.operation_a) && all.has(c.operation_b)) {
      refuse(
        ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
        'This combination of duties is not allowed',
      );
    }
  }
}

/** Every requested operation must exist in the catalogue (unknown ids are never stored). */
export function assertCataloguedOperations(
  operations: readonly string[],
): void {
  for (const id of operations) {
    if (!isCompleteMetadata(PRINCIPAL_OPERATION_METADATA[id])) {
      refuse(ErrorCode.ACCESS_OPERATION_UNKNOWN, 'Unknown operation');
    }
  }
}
