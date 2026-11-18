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
    expect(mockPost).toHaveBeenCalledWith('/lms/offline/packs', pack, {
      headers: { 'Idempotency-Key': expect.stringMatching(/^[0-9a-f-]{36}$/) },
    });
    expect(result.id).toBe('new-pack');
  });

  it('createOfflinePack refuses a pack without its school before any request', async () => {
    mockPost.mockClear();
    await expect(
      createOfflinePack({ tenant_id: 't1', school_id: '', name: 'x' } as never),
    ).rejects.toThrow(/school/);
    expect(mockPost).not.toHaveBeenCalled();
  });

  // ---- recordPackDownload ----

  it('recordPackDownload fails closed because the route serves no content', async () => {
    const deviceInfo = { platform: 'Android', model: 'Samsung Galaxy A03' };
    await expect(recordPackDownload('pack1', 'user1', deviceInfo)).rejects.toThrow(
      'content download is not available',
    );
    expect(mockPost).not.toHaveBeenCalled();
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
  // Conflict reads use the tenant-scoped, role-gated backend projection and
  // fail closed for tables that have no admitted current-row contract.

  it('fetchRecordById reads the admitted conflict projection by id', async () => {
    mockGet.mockResolvedValue({ data: { id: 'rec1', name: 'Record 1' } });
    const result = await fetchRecordById('grades', 'rec1');
    expect(mockGet).toHaveBeenCalledWith('/sync/conflicts/grades/rec1');
    expect(mockPost).not.toHaveBeenCalled();
    expect(result).toEqual({ id: 'rec1', name: 'Record 1' });
  });

  it('fetchRecordById treats a scoped 404 as a missing current row', async () => {
    mockGet.mockRejectedValue({ isAxiosError: true, response: { status: 404 } });
    await expect(fetchRecordById('attendance_records', 'missing')).resolves.toBeNull();
  });

  it('fetchRecordById fails closed without a request for unsupported tables', async () => {
    await expect(fetchRecordById('students', 's1')).rejects.toThrow(
      "Conflict evidence is unavailable for offline table 'students'",
    );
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
