import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { toast } from 'sonner';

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
  } satisfies AttendanceDraft,
  studentIds: ['stu1', 'stu2'],
  setAttendance: vi.fn(),
  existingSessions: [],
  createAttendanceSession: vi.fn().mockResolvedValue({ id: 'sess1' }),
  bulkUpsertAttendance: vi.fn().mockResolvedValue(undefined),
  isOnline: true,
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

  it('refuses an offline save with an explicit error and writes nothing (LB-18)', async () => {
    vi.mocked(toast.error).mockClear();
    const createAttendanceSession = vi.fn();
    const bulkUpsertAttendance = vi.fn();
    const opts = buildOptions({ isOnline: false, createAttendanceSession, bulkUpsertAttendance });
    const { result } = renderHook(() => useAttendanceConflicts(opts));
    await act(async () => {
      await result.current.handleSave();
    });
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/not saved: you are offline/i));
    expect(createAttendanceSession).not.toHaveBeenCalled();
    expect(bulkUpsertAttendance).not.toHaveBeenCalled();
  });

  it('reports a connection lost mid-save as not saved, never queued (LB-18)', async () => {
    vi.mocked(toast.error).mockClear();
    const createAttendanceSession = vi.fn().mockRejectedValue(new Error('Network Error: fetch failed'));
    const opts = buildOptions({ isOnline: true, sessionId: undefined, createAttendanceSession });
    const { result } = renderHook(() => useAttendanceConflicts(opts));
    await act(async () => {
      await result.current.handleSave();
    });
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/connection was lost/i));
  });

  it('refuses to persist a roster containing an unauthored mark', async () => {
    const createAttendanceSession = vi.fn();
    const opts = buildOptions({
      isOnline: false,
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

    expect(createAttendanceSession).not.toHaveBeenCalled();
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
    expect(createAttendanceSession).toHaveBeenCalledWith(
      {
        class_id: 'cls1',
        date: '2026-04-09',
        entries: [],
      },
      { idempotencyKey: expect.stringMatching(/:session$/) },
    );
  });

  it('reuses the register idempotency key on a retry of the same draft and renews it after success', async () => {
    const createAttendanceSession = vi.fn().mockResolvedValue({ id: 'sess99' });
    const bulkUpsertAttendance = vi
      .fn()
      .mockRejectedValueOnce(new Error('connection dropped'))
      .mockResolvedValue(undefined);
    const opts = buildOptions({
      isOnline: true,
      createAttendanceSession,
      bulkUpsertAttendance,
    });
    const { result } = renderHook(() => useAttendanceConflicts(opts));

    await act(async () => {
      await result.current.handleSave();
    });
    await act(async () => {
      await result.current.handleSave();
    });
    await act(async () => {
      await result.current.handleSave();
    });

    const entriesKeys = bulkUpsertAttendance.mock.calls.map(
      ([, options]) => (options as { idempotencyKey: string }).idempotencyKey,
    );
    expect(entriesKeys).toHaveLength(3);
    expect(entriesKeys[1]).toBe(entriesKeys[0]);
    expect(entriesKeys[2]).not.toBe(entriesKeys[1]);
  });

  it('tells the staff member the save did not happen when the server proves no effect', async () => {
    vi.mocked(toast.error).mockClear();
    const serverError = Object.assign(
      new Error('Attendance register changed concurrently; retry the request'),
      {
        response: {
          status: 409,
          data: {
            error: { code: 'ATTENDANCE.REGISTER.NOT_SAVED_RETRYABLE' },
          },
        },
      },
    );
    const bulkUpsertAttendance = vi.fn().mockRejectedValueOnce(serverError);
    const opts = buildOptions({ bulkUpsertAttendance });
    const { result } = renderHook(() => useAttendanceConflicts(opts));

    await act(async () => {
      await result.current.handleSave();
    });

    expect(toast.error).toHaveBeenCalledWith(
      expect.stringMatching(/not saved: .*save again/i),
    );
    expect(result.current.conflictDialogOpen).toBe(false);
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
