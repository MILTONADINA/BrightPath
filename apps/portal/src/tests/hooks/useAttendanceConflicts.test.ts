import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import { useAttendanceConflicts } from '@/hooks/useAttendanceConflicts';
import type { AttendanceDraft } from '@/pages/attendance-marking-guard';

// Pure React hook — no QueryClientProvider needed

const buildOptions = (
  overrides?: Partial<Parameters<typeof useAttendanceConflicts>[0]>,
) => ({
  classId: 'cls1',
  date: '2026-04-09',
  sessionType: 'morning',
  sessionId: undefined,
  attendance: {
    stu1: { status: 'present', remarks: '' },
    stu2: { status: 'absent', remarks: 'sick' },
  },
  studentIds: ['stu1', 'stu2'],
  setAttendance: vi.fn(),
  existingSessions: [],
  createAttendanceSession: vi.fn().mockResolvedValue({ id: 'sess1' }),
  bulkUpsertAttendance: vi.fn().mockResolvedValue(undefined),
  isOnline: true,
  queueOperation: vi.fn(),
  pendingCount: 0,
  ...overrides,
});

describe('useAttendanceConflicts', () => {
  it('returns conflict state and handlers', () => {
    const { result } = renderHook(() => useAttendanceConflicts(buildOptions()));
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('conflictDialogOpen');
    expect(result.current).toHaveProperty('setConflictDialogOpen');
    expect(result.current).toHaveProperty('conflictData');
    expect(result.current).toHaveProperty('handleSave');
    expect(result.current).toHaveProperty('handleConflictResolution');
    expect(result.current).toHaveProperty('sessionId');
    expect(result.current).toHaveProperty('setSessionId');
  });

  it('conflictDialogOpen defaults to false', () => {
    const { result } = renderHook(() => useAttendanceConflicts(buildOptions()));
    expect(result.current.conflictDialogOpen).toBe(false);
  });

  it('conflictData defaults to null', () => {
    const { result } = renderHook(() => useAttendanceConflicts(buildOptions()));
    expect(result.current.conflictData).toBeNull();
  });

  it('handleSave is a function', () => {
    const { result } = renderHook(() => useAttendanceConflicts(buildOptions()));
    expect(typeof result.current.handleSave).toBe('function');
  });

  it('handleConflictResolution is a function', () => {
    const { result } = renderHook(() => useAttendanceConflicts(buildOptions()));
    expect(typeof result.current.handleConflictResolution).toBe('function');
  });

  it('queues operations when offline', async () => {
    const queueOperation = vi.fn();
    const opts = buildOptions({ isOnline: false, queueOperation });
    const { result } = renderHook(() => useAttendanceConflicts(opts));
    await act(async () => {
      await result.current.handleSave();
    });
    expect(queueOperation).toHaveBeenCalled();
  });

  it('refuses to persist a roster containing an unauthored mark', async () => {
    const queueOperation = vi.fn();
    const createAttendanceSession = vi.fn();
    const opts = buildOptions({
      isOnline: false,
      queueOperation,
      createAttendanceSession,
      attendance: {
        stu1: { status: 'present', remarks: '' },
        stu2: { status: 'unmarked', remarks: '' },
      },
    });
    const { result } = renderHook(() => useAttendanceConflicts(opts));

    await act(async () => {
      await result.current.handleSave();
    });

    expect(queueOperation).not.toHaveBeenCalled();
    expect(createAttendanceSession).not.toHaveBeenCalled();
  });

  // R4-01 regression: the offline branch MUST persist the attendance_records op
  // through queueOperation. Previously MarkAttendance passed a no-op stub, so
  // these records were silently discarded while a success toast still showed.
  // Here we assert the records op is actually handed to the queue.
  //
  // MED sync-push-authz fix: the queued payload MUST conform to the backend
  // SyncPushAttendanceDto — a SINGLE attendance_records object with a
  // client-generated UUID `id` and the full roster under `entries[]`. The hook
  // must NOT queue a separate attendance_sessions op nor ship a raw records
  // array carrying the literal "pending" session_id (those never persist on
  // reconnect — the array fails the per-table DTO/FK validation).
  it('queues a single SyncPushAttendanceDto-shaped attendance_records op when offline', async () => {
    const queueOperation = vi.fn();
    const opts = buildOptions({
      isOnline: false,
      sessionId: undefined,
      queueOperation,
    });
    const { result } = renderHook(() => useAttendanceConflicts(opts));
    await act(async () => {
      await result.current.handleSave();
    });

    // No separate attendance_sessions op — the backend derives the parent
    // record from the record `id`.
    const sessionCall = queueOperation.mock.calls.find(
      ([op]) => op.table === 'attendance_sessions',
    );
    expect(sessionCall).toBeUndefined();

    // Exactly one attendance_records op carrying the full roster as entries.
    const recordsCalls = queueOperation.mock.calls.filter(
      ([op]) => op.table === 'attendance_records',
    );
    expect(recordsCalls).toHaveLength(1);
    const [op] = recordsCalls[0];
    expect(op.type).toBe('create');
    const data = op.data as {
      id: string;
      class_id: string;
      date: string;
      status: string;
      entries: Array<{ student_id: string; status: string }>;
    };
    // Client-generated UUID id (no literal "pending"), tenant/marked_by derived
    // server-side.
    expect(data.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(data.class_id).toBe('cls1');
    expect(data.date).toBe('2026-04-09');
    expect(data.status).toBe('submitted');
    expect(data).not.toHaveProperty('_base_updated_at');
    expect(data.entries).toEqual([
      { student_id: 'stu1', status: 'present' },
      { student_id: 'stu2', status: 'absent' },
    ]);
    // No legacy array payload and no "pending" session_id leaked through.
    expect(Array.isArray(op.data)).toBe(false);
    expect(JSON.stringify(op.data)).not.toContain('pending');
  });

  // The network-error fallback branch must queue the SAME DTO-shaped payload,
  // not the legacy records array.
  it('queues a SyncPushAttendanceDto-shaped op on network-error fallback', async () => {
    const queueOperation = vi.fn();
    const bulkUpsertAttendance = vi
      .fn()
      .mockRejectedValue(new Error('failed to fetch'));
    const opts = buildOptions({
      isOnline: true,
      sessionId: 'sess-existing',
      existingSessions: [
        {
          id: 'sess-existing',
          class_id: 'cls1',
          date: '2026-04-09',
          updated_at: '2026-04-09T08:15:00.000Z',
        },
      ],
      bulkUpsertAttendance,
      queueOperation,
    });
    const { result } = renderHook(() => useAttendanceConflicts(opts));
    await act(async () => {
      await result.current.handleSave();
    });
    const recordsCall = queueOperation.mock.calls.find(
      ([op]) => op.table === 'attendance_records',
    );
    expect(recordsCall).toBeTruthy();
    expect(recordsCall![0]).toMatchObject({
      type: 'update',
      conflictResolution: 'manual',
    });
    const data = recordsCall![0].data as {
      id: string;
      _base_updated_at: string;
      entries: unknown[];
    };
    expect(Array.isArray(recordsCall![0].data)).toBe(false);
    expect(data.id).toBe('sess-existing');
    expect(data._base_updated_at).toBe('2026-04-09T08:15:00.000Z');
    expect(Array.isArray(data.entries)).toBe(true);
    expect(data.entries).toHaveLength(2);
  });

  it('queues an existing offline register with its observed server version', async () => {
    const queueOperation = vi.fn();
    const opts = buildOptions({
      isOnline: false,
      sessionId: 'sess-existing',
      existingSessions: [
        {
          id: 'sess-existing',
          class_id: 'cls1',
          date: '2026-04-09',
          updated_at: '2026-04-09T07:30:00.000Z',
        },
      ],
      queueOperation,
    });
    const { result } = renderHook(() => useAttendanceConflicts(opts));

    await act(async () => {
      await result.current.handleSave();
    });

    expect(queueOperation).toHaveBeenCalledWith({
      type: 'update',
      table: 'attendance_records',
      conflictResolution: 'manual',
      data: expect.objectContaining({
        id: 'sess-existing',
        _base_updated_at: '2026-04-09T07:30:00.000Z',
      }),
    });
  });

  it('calls createAttendanceSession when online and no sessionId', async () => {
    const createAttendanceSession = vi.fn().mockResolvedValue({ id: 'sess99' });
    const bulkUpsertAttendance = vi.fn().mockResolvedValue(undefined);
    const opts = buildOptions({
      isOnline: true,
      createAttendanceSession,
      bulkUpsertAttendance,
    });
    const { result } = renderHook(() => useAttendanceConflicts(opts));
    await act(async () => {
      await result.current.handleSave();
    });
    expect(createAttendanceSession).toHaveBeenCalledWith({
      class_id: 'cls1',
      date: '2026-04-09',
      entries: [],
    });
  });

  it('sends only whitelisted bulk-entry DTO keys and maps remarks to notes', async () => {
    const bulkUpsertAttendance = vi.fn().mockResolvedValue(undefined);
    const opts = buildOptions({ bulkUpsertAttendance });
    const { result } = renderHook(() => useAttendanceConflicts(opts));

    await act(async () => {
      await result.current.handleSave();
    });

    expect(bulkUpsertAttendance).toHaveBeenCalledTimes(1);
    const [entries] = bulkUpsertAttendance.mock.calls[0];
    expect(entries).toHaveLength(2);
    expect(entries).toEqual([
      {
        attendance_record_id: 'sess1',
        student_id: 'stu1',
        status: 'present',
      },
      {
        attendance_record_id: 'sess1',
        student_id: 'stu2',
        status: 'absent',
        notes: 'sick',
      },
    ]);
  });

  it('handleConflictResolution keep-server triggers page reload', async () => {
    const reloadSpy = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { reload: reloadSpy },
    });
    const { result } = renderHook(() => useAttendanceConflicts(buildOptions()));
    await act(async () => {
      await result.current.handleConflictResolution('keep-server');
    });
    expect(reloadSpy).toHaveBeenCalled();
  });

  it('applies every previewed merge status and remark to the editable register', async () => {
    const setAttendance = vi.fn();
    const { result } = renderHook(() =>
      useAttendanceConflicts(buildOptions({ setAttendance })),
    );

    await act(async () => {
      await result.current.handleConflictResolution('merge', [
        { student_id: 'stu1', status: 'present', remarks: 'local note' },
        { student_id: 'stu2', status: 'absent', remarks: '' },
        { student_id: 'stu3', status: 'late', remarks: 'server-only note' },
      ]);
    });

    expect(setAttendance).toHaveBeenCalledWith({
      stu1: { status: 'present', remarks: 'local note' },
      stu2: { status: 'absent', remarks: '' },
      stu3: { status: 'late', remarks: 'server-only note' },
    });
  });

  it('keeps a server row with an unknown status in the conflict data', async () => {
    const bulkUpsertAttendance = vi
      .fn()
      .mockRejectedValue(new Error('attendance conflict'));
    const draft: AttendanceDraft = {
      stu1: { status: 'present', remarks: '' },
      stu2: { status: 'absent', remarks: 'sick' },
    };
    const opts = buildOptions({
      sessionId: 'sess-existing',
      bulkUpsertAttendance,
      existingSessions: [
        {
          id: 'sess-existing',
          class_id: 'cls1',
          date: '2026-04-09',
          updated_at: '2026-04-09T08:15:00.000Z',
          attendance_entries: [
            { student_id: 'stu1', status: 'archived', notes: 'odd' },
            { student_id: 'stu2', status: 'half_day', notes: null },
          ],
        },
      ],
    });
    const { result } = renderHook(() =>
      useAttendanceConflicts({ ...opts, attendance: draft }),
    );
    await act(async () => {
      await result.current.handleSave();
    });
    expect(result.current.conflictDialogOpen).toBe(true);
    expect(result.current.conflictData?.server).toEqual([
      { student_id: 'stu1', status: 'archived', remarks: 'odd' },
      { student_id: 'stu2', status: 'half_day', remarks: '' },
    ]);
  });

  it('setSessionId updates sessionId', () => {
    const { result } = renderHook(() => useAttendanceConflicts(buildOptions()));
    act(() => {
      result.current.setSessionId('new-session');
    });
    expect(result.current.sessionId).toBe('new-session');
  });

  it('returns early when classId is undefined', async () => {
    const createAttendanceSession = vi.fn();
    const opts = buildOptions({ classId: undefined, createAttendanceSession });
    const { result } = renderHook(() => useAttendanceConflicts(opts));
    await act(async () => {
      await result.current.handleSave();
    });
    expect(createAttendanceSession).not.toHaveBeenCalled();
  });
});
