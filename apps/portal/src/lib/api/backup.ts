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

export async function restoreBackup(
  backup: BackupExport,
): Promise<{ restored: Record<string, number> } | unknown> {
  const { data } = await backendApi.post('/backup/restore', backup);
  return data;
}
