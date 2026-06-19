/**
 * Tests for lib/api/offline.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchOfflinePacks,
  createOfflinePack,
  recordPackDownload,
  logPWAInstallation,
  fetchRecordById,
  insertRecord,
  updateRecord,
  deleteRecord,
} from '@/lib/api/offline';

describe('api/offline', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({ data: {} });
    mockDelete.mockResolvedValue({ data: {} });
  });

  // ---- fetchOfflinePacks ----

  it('fetchOfflinePacks calls GET /lms/offline/packs without filter', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'pack1', name: 'Math Pack' }] });
    const result = await fetchOfflinePacks();
    expect(mockGet).toHaveBeenCalledWith('/lms/offline/packs', { params: undefined });
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Math Pack');
  });

  it('fetchOfflinePacks passes classId filter when provided', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchOfflinePacks('class1');
    expect(mockGet).toHaveBeenCalledWith('/lms/offline/packs', {
      params: { classId: 'class1' },
    });
  });

  // ---- createOfflinePack ----

  it('createOfflinePack posts to /lms/offline/packs', async () => {
    const pack = {
      tenant_id: 't1',
      school_id: 's1',
      name: 'Science Pack',
      description: 'Grade 5 Science',
      course_id: 'c1',
      department_id: null,
      class_id: 'cl1',
      term_id: 'term1',
      manifest: { files: [] },
      size_bytes: null,
      file_count: 0,
      is_published: false,
      published_at: null,
    };
    mockPost.mockResolvedValue({ data: { id: 'new-pack', ...pack } });
    const result = await createOfflinePack(pack);
    expect(mockPost).toHaveBeenCalledWith('/lms/offline/packs', pack);
    expect(result.id).toBe('new-pack');
  });

  // ---- recordPackDownload ----

  it('recordPackDownload posts to /lms/offline/packs/:id/download', async () => {
    const deviceInfo = { platform: 'Android', model: 'Samsung Galaxy A03' };
    await recordPackDownload('pack1', 'user1', deviceInfo);
    expect(mockPost).toHaveBeenCalledWith('/lms/offline/packs/pack1/download', {
      device_info: deviceInfo,
    });
  });

  // ---- logPWAInstallation ----

  it('logPWAInstallation posts to /lms/pwa/install', async () => {
    const deviceInfo = { browser: 'Chrome', os: 'Android' };
    await logPWAInstallation('tenant1', 'user1', deviceInfo, 'browser');
    expect(mockPost).toHaveBeenCalledWith('/lms/pwa/install', {
      device_info: deviceInfo,
      install_source: 'browser',
    });
  });

  it('logPWAInstallation supports store install source', async () => {
    await logPWAInstallation('tenant1', null, {}, 'store');
    expect(mockPost).toHaveBeenCalledWith('/lms/pwa/install', {
      device_info: {},
      install_source: 'store',
    });
  });

  // ---- fetchRecordById (R4-13) ----
  // The backend sync module exposes NO GET /sync/record/:table/:id route, so
  // conflict detection must read the real POST /sync/offline-pack endpoint and
  // resolve the record client-side.

  it('fetchRecordById reads POST /sync/offline-pack and resolves the record by id', async () => {
    mockPost.mockResolvedValue({
      data: { data: { students: [{ id: 'rec1', name: 'Record 1' }, { id: 'rec2' }] } },
    });
    const result = await fetchRecordById('students', 'rec1');
    expect(mockPost).toHaveBeenCalledWith('/sync/offline-pack', { tables: ['students'] });
    // It must NOT hit the non-existent GET sync record route.
    expect(mockGet).not.toHaveBeenCalledWith('/sync/record/students/rec1');
    expect(result).toEqual({ id: 'rec1', name: 'Record 1' });
  });

  it('fetchRecordById returns null when the record is not in the pack', async () => {
    mockPost.mockResolvedValue({ data: { data: { students: [{ id: 'other' }] } } });
    const result = await fetchRecordById('students', 'nonexistent');
    expect(result).toBeNull();
  });

  it('fetchRecordById returns null without any request for tables the pack route cannot serve', async () => {
    // grades / attendance_records are not in ALLOWED_READ_TABLES — firing a
    // request there would 404 on every queued op (the original R4-13 bug).
    const result = await fetchRecordById('grades', 'g1');
    expect(result).toBeNull();
    expect(mockPost).not.toHaveBeenCalled();
    expect(mockGet).not.toHaveBeenCalled();
  });

  // ---- insertRecord ----

  it('insertRecord posts to /sync/record/:table', async () => {
    const recordData = { name: 'New Student', grade: 5 };
    await insertRecord('students', recordData);
    expect(mockPost).toHaveBeenCalledWith('/sync/record/students', recordData);
  });

  // ---- updateRecord ----

  it('updateRecord patches /sync/record/:table/:id', async () => {
    const updates = { grade: 6, updated_at: '2026-01-01' };
    await updateRecord('students', 'rec1', updates);
    expect(mockPatch).toHaveBeenCalledWith('/sync/record/students/rec1', updates);
  });

  // ---- deleteRecord ----

  it('deleteRecord calls DELETE /sync/record/:table/:id', async () => {
    await deleteRecord('attendance', 'att1');
    expect(mockDelete).toHaveBeenCalledWith('/sync/record/attendance/att1');
  });
});
