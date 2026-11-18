/**
 * Offline & PWA API Service
 *
 * Handles offline content packs, PWA installations, and sync operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import axios from 'axios';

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

/** The backend currently records download analytics only; no bytes are served. */
export const OFFLINE_PACK_DOWNLOAD_AVAILABLE = false;

// ============================================================================
// OFFLINE PACKS
// ============================================================================

/**
 * Fetch published offline packs with optional class filter.
 */
export async function fetchOfflinePacks(classId?: string): Promise<OfflinePack[]> {
  const { data } = await backendApi.get<OfflinePack[]>('/lms/offline/packs', {
    params: classId ? { classId } : undefined,
  });
  return data;
}

/**
 * Create an offline pack.
 */
export async function createOfflinePack(
  pack: Omit<OfflinePack, 'id' | 'created_at' | 'download_count' | 'version'>,
  idempotencyKey: string = crypto.randomUUID(),
): Promise<OfflinePack> {
  // POST /lms/offline/packs requires an Idempotency-Key naming one intent and a
  // school_id (the pack's school scope; part of the pack shape).
  if (!pack.school_id) throw new Error('An offline pack needs its school');
  const { data } = await backendApi.post<OfflinePack>('/lms/offline/packs', pack, {
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  return data;
}

/**
 * Record a pack download and increment download count.
 */
export async function recordPackDownload(
  _packId: string,
  _userId: string,
  deviceInfo: Record<string, unknown>
): Promise<void> {
  void deviceInfo;
  throw new Error('Offline pack content download is not available');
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

/** Tables with an authorized current-row conflict contract on the backend. */
const CONFLICT_READABLE_TABLES = new Set(['attendance_records', 'grades']);

/**
 * Fetch a record from a table by ID for offline-sync conflict detection.
 *
 * Unsupported tables fail closed before replay. A 404 from the admitted route
 * means the tenant-authorized row does not currently exist; every other read
 * failure remains indeterminate and must stop the replay.
 */
export async function fetchRecordById(
  table: string,
  recordId: string
): Promise<Record<string, unknown> | null> {
  if (!CONFLICT_READABLE_TABLES.has(table)) {
    throw new Error(`Conflict evidence is unavailable for offline table '${table}'`);
  }
  try {
    const { data } = await backendApi.get<Record<string, unknown>>(
      `/sync/conflicts/${table}/${recordId}`
    );
    return data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}

/**
 * Insert a record into a table.
 */
export async function insertRecord(table: string, data: Record<string, unknown>): Promise<void> {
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
