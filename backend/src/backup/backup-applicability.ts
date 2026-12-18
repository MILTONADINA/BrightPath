import type { BackupOperationId } from './backup-profile.guard';

/**
 * FR-008 deny-only term for the tenant-facing /backup/* operations
 * (INV-AUTHZ-190: every converted gate keeps a register-cell term beside the
 * runtime admission term). No requirement row for these operations exists in
 * docs/product/PRODUCT_REQUIREMENT_REGISTER.csv: O-81-1 lets a later profile
 * list them only with an OWNER-EXPORT-001 purpose, limits, expiry and audit,
 * and that owner decision is not recorded. An operation with no registered
 * row is never activatable, so in a release-restricted runtime a signed
 * manifest naming a /backup route is still refused until the governed
 * register rebind adds the row (development/test keep the legacy set alone,
 * as academic-structure-applicability.ts does).
 */
export const BACKUP_OPERATION_REQUIREMENT: Readonly<
  Record<BackupOperationId, string | null>
> = Object.freeze({
  'backup.status': null,
  'backup.export': null,
  'backup.restore': null,
});

/** True only for an operation whose requirement row is registered. */
export function backupRowActivatable(operationId: string): boolean {
  const row = (BACKUP_OPERATION_REQUIREMENT as Record<string, string | null>)[
    operationId
  ];
  return typeof row === 'string';
}
