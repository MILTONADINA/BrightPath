/**
 * Offline & PWA API Service
 *
 * Handles offline content packs, PWA installations, and sync operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface OfflinePack {
  id: string;
  tenant_id: string;
  school_id: string;
  name: string;
  description: string | null;
  course_id: string | null;
  department_id: string | null;
  class_id: string | null;
  term_id: string | null;
  manifest: Record<string, unknown>;
  size_bytes: number | null;
  file_count: number;
  version: number;
  is_published: boolean;
  published_at: string | null;
  download_count: number;
  created_at: string;
}

export interface OfflinePackDownload {
  id: string;
  pack_id: string;
  user_id: string;
  device_info: Record<string, unknown>;
  downloaded_at: string;
  sync_state: 'pending' | 'synced' | 'failed';
  created_at: string;
}

export interface PWAInstallation {
  id: string;
  user_id: string | null;
  tenant_id: string;
  device_info: Record<string, unknown>;
  install_source: 'browser' | 'store';
  created_at: string;
}

// ============================================================================
// OFFLINE PACKS
// ============================================================================

/**
 * Fetch published offline packs with optional class filter.
 */
export async function fetchOfflinePacks(
  classId?: string
): Promise<OfflinePack[]> {
  const { data } = await backendApi.get<OfflinePack[]>('/lms/offline/packs', {
    params: classId ? { classId } : undefined,
  });
  return data;
}

/**
 * Create an offline pack.
 */
export async function createOfflinePack(
  pack: Omit<OfflinePack, 'id' | 'created_at' | 'download_count' | 'version'>
): Promise<OfflinePack> {
  const { data } = await backendApi.post<OfflinePack>(
    '/lms/offline/packs',
    pack
  );
  return data;
}

/**
 * Record a pack download and increment download count.
 */
export async function recordPackDownload(
  packId: string,
  _userId: string,
  deviceInfo: Record<string, unknown>
): Promise<void> {
  await backendApi.post(`/lms/offline/packs/${packId}/download`, {
    device_info: deviceInfo,
  });
}

// ============================================================================
// PWA INSTALLATIONS
// ============================================================================

/**
 * Log a PWA installation.
 */
export async function logPWAInstallation(
  _tenantId: string,
  _userId: string | null,
  deviceInfo: Record<string, unknown>,
  installSource: 'browser' | 'store'
): Promise<void> {
  await backendApi.post('/lms/pwa/install', {
    device_info: deviceInfo,
    install_source: installSource,
  });
}

// ============================================================================
// OFFLINE SYNC OPERATIONS
// ============================================================================

/**
 * Tables whose current server state is exposed by POST /sync/offline-pack.
 * These mirror ALLOWED_READ_TABLES in backend/src/sync/sync-offline.controller.ts.
 * Any other table has no server read route, so conflict detection cannot run
 * for it and must be treated as "no conflict" rather than firing a guaranteed
 * 404 against a non-existent GET endpoint.
 */
const CONFLICT_READABLE_TABLES = new Set([
  'students',
  'classes',
  'subjects',
  'staff',
]);

/**
 * Fetch a record from a table by ID for offline-sync conflict detection.
 *
 * The backend sync module exposes NO `GET /sync/record/:table/:id` route — only
 * POST/PATCH/DELETE record routes plus the `POST /sync/offline-pack` read route
 * (sync-offline.controller.ts). The previous GET call therefore 404'd on every
 * queued op, so detectConflict() always swallowed it as "no conflict" and the
 * conflict-resolution subsystem was dead (R4-13).
 *
 * This now reads the real offline-pack endpoint and resolves the single record
 * client-side. For tables the pack route does not serve, it returns null (no
 * server copy available → treat as no conflict) instead of a doomed request.
 */
export async function fetchRecordById(
  table: string,
  recordId: string
): Promise<Record<string, unknown> | null> {
  if (!CONFLICT_READABLE_TABLES.has(table)) {
    return null;
  }
  const { data } = await backendApi.post<{
    data?: Record<string, Array<Record<string, unknown>>>;
  }>('/sync/offline-pack', { tables: [table] });
  const rows = data?.data?.[table] ?? [];
  return rows.find((row) => row.id === recordId) ?? null;
}

/**
 * Insert a record into a table.
 */
export async function insertRecord(
  table: string,
  data: Record<string, unknown>
): Promise<void> {
  await backendApi.post(`/sync/record/${table}`, data);
}

/**
 * Update a record in a table.
 */
export async function updateRecord(
  table: string,
  id: string,
  data: Record<string, unknown>
): Promise<void> {
  await backendApi.patch(`/sync/record/${table}/${id}`, data);
}

/**
 * Delete a record from a table.
 */
export async function deleteRecord(table: string, id: string): Promise<void> {
  await backendApi.delete(`/sync/record/${table}/${id}`);
}
