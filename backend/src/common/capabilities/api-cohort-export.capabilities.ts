import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '../../auth/roles.decorator';
import type { AppRole } from '../../auth/app-roles';
import type { CohortExportPurpose } from '../../export/api-cohort-export.helper';

/**
 * BPB-API-COHORT-EXPORT capabilities (feature 52). One capability per purpose and per
 * action, so a data-subject export, an administrative report, a regulator handover and
 * support evidence are separately grantable (FR-005).
 *
 * Routes decide by stored named school grants (feature 30 FR-072); no role holds one
 * by default and role rank never grants a capability (INV-AUTHZ-001). The role table
 * below is empty and bound by no module.
 */

export type CohortExportAction =
  'REQUEST' | 'READ' | 'CANCEL' | 'REVOKE' | 'RETRIEVE';

export function cohortExportCapability(
  purpose: CohortExportPurpose,
  action: CohortExportAction,
): string {
  return `export.${purpose.toLowerCase()}.${action.toLowerCase()}`;
}

/**
 * The purposes a school grant can name (PROVISIONAL, OWNER-GRANT-001): the two
 * school-internal ones. Regulator handover and support evidence have no holder.
 */
const GRANTABLE_PURPOSES: readonly CohortExportPurpose[] = [
  'ADMINISTRATIVE_REPORT',
  'DATA_SUBJECT_PORTABILITY',
];

/** The school-grant ids that open the grant door of one route action. */
export function cohortExportDoorCapabilities(
  action: CohortExportAction,
): string[] {
  return GRANTABLE_PURPOSES.map((p) => cohortExportCapability(p, action));
}

/** The outer route gate: a role passes it; anyone else needs a school grant. */
export const COHORT_EXPORT_ROUTE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.REGISTRAR,
] as const;

/** No role holds any export capability. */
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
