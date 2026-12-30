/**
 * FR-006 authority namespaces for the feature 14 persistence-contract gate.
 *
 * A provider reference is unique per merchant (provider) account, and a learner
 * number per leaf school: the same value in another account or school is a
 * valid, independent namespace. A foreign link must stay inside the same
 * tenant and, for school-scoped rows, the same leaf school.
 *
 * The schema review reports unique constraints whose namespace is wider than
 * the authority (e.g. payments (tenant_id, payment_reference) has no merchant
 * account column). It never changes the schema: a narrower namespace needs a
 * migration owned by the feature that owns the table. Pure.
 */

import {
  isSameScopeLink,
  namespaceKey,
} from '../graph-domain-persistence-policy-helper';
import type { ContractFinding } from './contract-findings.helper';
import type { PrismaModelFacts } from './prisma-schema-parser.helper';
import {
  LEAF_ORGANIZATION_COLUMN,
  SCOPE_CHECKED_SCHEMAS,
  TENANT_COLUMN,
} from './scope-class.helper';

// --------------------------------------------------------------- key builders

export interface MerchantAccountScope {
  tenantId: string;
  merchantAccountId: string;
}

export interface LeafSchoolScope {
  tenantId: string;
  organizationId: string;
}

/** Provider reference namespace: tenant + merchant (provider) account. */
export function providerReferenceNamespaceKey(
  scope: MerchantAccountScope,
  providerReference: string,
): string {
  if (!providerReference) throw new Error('provider reference must be present');
  return namespaceKey(
    'PROVIDER_ACCOUNT',
    [scope.tenantId, scope.merchantAccountId],
    providerReference,
  );
}

/** Learner identifier namespace: tenant + ADR-006 leaf school. */
export function learnerIdNamespaceKey(
  scope: LeafSchoolScope,
  learnerId: string,
): string {
  if (!learnerId) throw new Error('learner id must be present');
  return namespaceKey(
    'SCHOOL',
    [scope.tenantId, scope.organizationId],
    learnerId,
  );
}

/** Two keys collide only inside one namespace. */
export function namespacesCollide(a: string, b: string): boolean {
  return a === b;
}

// ------------------------------------------------------------- link checking

export interface ScopedEndpoint {
  tenantId: string | null | undefined;
  organizationId?: string | null;
}

export type ScopedLinkVerdict =
  | { ok: true }
  | {
      ok: false;
      reason: 'SCOPE_INCOMPLETE' | 'WRONG_TENANT_LINK' | 'WRONG_SCHOOL_LINK';
    };

/**
 * A foreign link is accepted only inside one tenant and, when the link is
 * school-scoped, inside one leaf school. Missing scope is refused, never
 * widened.
 */
export function checkScopedLink(
  source: ScopedEndpoint,
  target: ScopedEndpoint,
  requiresSchool: boolean,
): ScopedLinkVerdict {
  if (!source.tenantId || !target.tenantId)
    return { ok: false, reason: 'SCOPE_INCOMPLETE' };
  if (source.tenantId !== target.tenantId)
    return { ok: false, reason: 'WRONG_TENANT_LINK' };
  if (!requiresSchool) return { ok: true };
  if (!source.organizationId || !target.organizationId) {
    return { ok: false, reason: 'SCOPE_INCOMPLETE' };
  }
  const same = isSameScopeLink(
    {
      tenantId: source.tenantId,
      organizationId: source.organizationId ?? null,
    },
    {
      tenantId: target.tenantId,
      organizationId: target.organizationId ?? null,
    },
  );
  return same ? { ok: true } : { ok: false, reason: 'WRONG_SCHOOL_LINK' };
}

// ------------------------------------------------------------ schema review

/** Columns that hold an external payment/provider reference. */
export const PROVIDER_REFERENCE_COLUMN =
  /^(payment|provider|gateway|transaction|checkout|external)_(reference|ref)$/i;

/** Columns that name the merchant (provider) account namespace. */
export const MERCHANT_ACCOUNT_COLUMN =
  /^(merchant|provider|payment_provider)_account_id$/i;

/** Columns that hold a school-issued learner identifier. */
export const LEARNER_ID_COLUMN =
  /^(admission_number|learner_number|student_number)$/i;

export type NamespaceReason =
  | 'PROVIDER_REFERENCE_NOT_SCOPED_TO_MERCHANT_ACCOUNT'
  | 'LEARNER_ID_NOT_SCOPED_TO_SCHOOL'
  | 'NAMESPACE_WITHOUT_TENANT';

function subjectOf(table: string, unique: readonly string[]): string {
  return `${table}.unique(${unique.join(',')})`;
}

export function reviewNamespaceUniques(
  models: readonly PrismaModelFacts[],
): ContractFinding[] {
  const findings: ContractFinding[] = [];
  for (const model of models) {
    if (!SCOPE_CHECKED_SCHEMAS.includes(model.schema ?? 'public')) continue;
    for (const unique of model.uniques) {
      const provider = unique.some((c) => PROVIDER_REFERENCE_COLUMN.test(c));
      const learner = unique.some((c) => LEARNER_ID_COLUMN.test(c));
      if (!provider && !learner) continue;
      const subject = subjectOf(model.table, unique);
      const push = (reason: NamespaceReason, detail: string) =>
        findings.push({ rule: 'FR-006', subject, reason, detail });
      if (!unique.includes(TENANT_COLUMN)) {
        push(
          'NAMESPACE_WITHOUT_TENANT',
          'unique namespace does not include tenant_id',
        );
      }
      if (provider && !unique.some((c) => MERCHANT_ACCOUNT_COLUMN.test(c))) {
        push(
          'PROVIDER_REFERENCE_NOT_SCOPED_TO_MERCHANT_ACCOUNT',
          'the same provider reference in another merchant account would collide',
        );
      }
      if (learner && !unique.includes(LEAF_ORGANIZATION_COLUMN)) {
        push(
          'LEARNER_ID_NOT_SCOPED_TO_SCHOOL',
          'the same learner number in another leaf school of the tenant would collide',
        );
      }
    }
  }
  return findings;
}
