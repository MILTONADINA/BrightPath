import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '../../auth/roles.decorator';
import type { AppRole } from '../../auth/app-roles';
import type { CohortExportPurpose } from '../../export/api-cohort-export.helper';

/**
 * BPB-API-COHORT-EXPORT capabilities (feature 52). One capability per purpose and per
 * action, so a data-subject export, an administrative report, a regulator handover and
 * support evidence are separately grantable (FR-005).
 *
 * Grants are DENY-BY-DEFAULT: which roles hold which export capability is owner
 * decision OWNER-GRANT-001 (undecided), so the grant table is empty and every call is
 * refused. Role rank never grants a capability (INV-AUTHZ-001).
 */

export type CohortExportAction =
  'REQUEST' | 'READ' | 'CANCEL' | 'REVOKE' | 'RETRIEVE';

export function cohortExportCapability(
  purpose: CohortExportPurpose,
  action: CohortExportAction,
): string {
  return `export.${purpose.toLowerCase()}.${action.toLowerCase()}`;
}

/** The outer route gate: only these roles even reach the capability check. */
export const COHORT_EXPORT_ROUTE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.REGISTRAR,
] as const;

/** OWNER-GRANT-001 undecided: no role holds any export capability yet. */
export const COHORT_EXPORT_GRANTS: Readonly<
  Record<string, readonly AppRole[]>
> = {};

export function holdsCohortExportCapability(
  roles: readonly string[] | undefined,
  capability: string,
  grants: Readonly<Record<string, readonly string[]>> = COHORT_EXPORT_GRANTS,
): boolean {
  const granted = grants[capability];
  if (!granted || granted.length === 0 || !roles) return false;
  return roles.some((r) => granted.includes(r));
}

export function assertCohortExportCapability(
  roles: readonly string[] | undefined,
  capability: string,
  grants?: Readonly<Record<string, readonly string[]>>,
): void {
  if (!holdsCohortExportCapability(roles, capability, grants)) {
    throw new ForbiddenException('Export capability not granted');
  }
}
