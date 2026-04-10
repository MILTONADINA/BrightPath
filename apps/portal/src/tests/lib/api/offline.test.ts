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

  // ---- fetchRecordById ----

  it('fetchRecordById calls GET /lms/sync/record/:table/:id', async () => {
    mockGet.mockResolvedValue({ data: { id: 'rec1', name: 'Record 1' } });
    const result = await fetchRecordById('students', 'rec1');
    expect(mockGet).toHaveBeenCalledWith('/lms/sync/record/students/rec1');
    expect(result).toEqual({ id: 'rec1', name: 'Record 1' });
  });

  it('fetchRecordById returns null when record not found', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await fetchRecordById('students', 'nonexistent');
    expect(result).toBeNull();
  });

  // ---- insertRecord ----

  it('insertRecord posts to /lms/sync/record/:table', async () => {
    const recordData = { name: 'New Student', grade: 5 };
    await insertRecord('students', recordData);
    expect(mockPost).toHaveBeenCalledWith('/lms/sync/record/students', recordData);
  });

  // ---- updateRecord ----

  it('updateRecord patches /lms/sync/record/:table/:id', async () => {
    const updates = { grade: 6, updated_at: '2026-01-01' };
    await updateRecord('students', 'rec1', updates);
    expect(mockPatch).toHaveBeenCalledWith('/lms/sync/record/students/rec1', updates);
  });

  // ---- deleteRecord ----

  it('deleteRecord calls DELETE /lms/sync/record/:table/:id', async () => {
    await deleteRecord('attendance', 'att1');
    expect(mockDelete).toHaveBeenCalledWith('/lms/sync/record/attendance/att1');
  });
});
