/**
 * Backup API — real wiring to the NestJS /backup endpoints.
 *
 * Replaces the fabricated 14-row mock the BackupRestoreConsole used to render.
 * - GET  /backup/status  → last backup time + estimated size + tables
 * - POST /backup/export  → full tenant data export (JSON) for download
 * - POST /backup/restore → restore a previously-exported backup JSON
 */

import { backendApi } from './backend-api-client';

export interface BackupStatus {
  lastBackupAt: string | null;
  estimatedSize: string;
  tablesIncluded: string[];
  tenantId: string;
}

export interface BackupExport {
  exportedAt: string;
  tenantId: string;
  tables: Record<string, unknown[]>;
  metadata: {
    version: string;
    tableCount: number;
    totalRecords: number;
  };
}

export async function fetchBackupStatus(): Promise<BackupStatus> {
  const { data } = await backendApi.get<BackupStatus>('/backup/status');
  return data;
}

export async function exportBackup(): Promise<BackupExport> {
  const { data } = await backendApi.post<BackupExport>('/backup/export');
  return data;
}

/** Exact literal the restore DTO requires (feature 81 FR-003, INV-SEC-013). */
export const RESTORE_CONFIRMATION = 'RESTORE_TENANT_DATA' as const;

export async function restoreBackup(
  backup: BackupExport,
  confirmation: typeof RESTORE_CONFIRMATION,
  idempotencyKey: string = crypto.randomUUID(),
): Promise<{ restored: Record<string, number> } | unknown> {
  const { data } = await backendApi.post(
    '/backup/restore',
    { ...backup, confirmation },
    { headers: { 'Idempotency-Key': idempotencyKey } },
  );
  return data;
}

/** O-53-4 registered code for a profile-disabled operation (feature 81 O-81-1). */
export const RELEASE_OPERATION_DISABLED_CODE = 'RELEASE.OPERATION.DISABLED' as const;

/** True for the 404 RELEASE.OPERATION.DISABLED answer; discriminates by code only. */
export function isBackupOperationDisabled(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const response = (error as { response?: { status?: number; data?: unknown } }).response;
  if (response?.status !== 404 || typeof response.data !== 'object' || response.data === null) {
    return false;
  }
  const body = response.data as { code?: unknown; error?: { code?: unknown } | null };
  return (
    body.code === RELEASE_OPERATION_DISABLED_CODE ||
    body.error?.code === RELEASE_OPERATION_DISABLED_CODE
  );
}

/** Plain copy shown when the release profile does not admit a backup operation. */
export const BACKUP_NOT_AVAILABLE_MESSAGE = 'Backup and restore are not available in this release.';
