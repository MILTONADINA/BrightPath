import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import { useAttendanceConflicts } from '@/hooks/useAttendanceConflicts';

// Pure React hook — no QueryClientProvider needed

const buildOptions = (overrides?: Partial<Parameters<typeof useAttendanceConflicts>[0]>) => ({
  classId: 'cls1',
  date: '2026-04-09',
  sessionType: 'morning',
  sessionId: undefined,
  attendance: {
    stu1: { status: 'present', remarks: '' },
    stu2: { status: 'absent', remarks: 'sick' },
  },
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

  // R4-01 regression: the offline branch MUST persist the attendance_records op
  // through queueOperation. Previously MarkAttendance passed a no-op stub, so
  // these records were silently discarded while a success toast still showed.
  // Here we assert the records op is actually handed to the queue.
  it('persists the attendance_records op (and a session op) to the queue when offline', async () => {
    const queueOperation = vi.fn();
    const opts = buildOptions({ isOnline: false, sessionId: undefined, queueOperation });
    const { result } = renderHook(() => useAttendanceConflicts(opts));
    await act(async () => {
      await result.current.handleSave();
    });
    // No existing session id -> a session create op is queued first.
    expect(queueOperation).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'create', table: 'attendance_sessions' })
    );
    // The actual attendance records op carries every marked student.
    const recordsCall = queueOperation.mock.calls.find(
      ([op]) => op.table === 'attendance_records'
    );
    expect(recordsCall).toBeTruthy();
    expect(Array.isArray(recordsCall![0].data)).toBe(true);
    expect(recordsCall![0].data).toHaveLength(2);
  });

  it('calls createAttendanceSession when online and no sessionId', async () => {
    const createAttendanceSession = vi.fn().mockResolvedValue({ id: 'sess99' });
    const bulkUpsertAttendance = vi.fn().mockResolvedValue(undefined);
    const opts = buildOptions({ isOnline: true, createAttendanceSession, bulkUpsertAttendance });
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
