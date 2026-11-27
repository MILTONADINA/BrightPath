/**
 * INV-CONTRACT-035: the discriminant DataImportLogController persists
 * (AuditService.recordImportOutcome) and the import-history reader filters on
 * (AdminController.getImportHistory). One shared literal pair, imported by both
 * so the producer and reader cannot drift apart.
 */
export const IMPORT_AUDIT_RESOURCE_TYPE = 'import';
export const IMPORT_AUDIT_ACTION_PREFIX = 'import_';
