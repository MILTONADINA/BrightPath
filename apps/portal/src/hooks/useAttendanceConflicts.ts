import { useState, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import {
  type AttendanceDraft,
  isMarkedAttendanceStatus,
  requireCompleteAttendanceEntries,
} from '@/pages/attendance-marking-guard';
import type { AttendanceEntryInput, CreateAttendanceInput } from '@/hooks/useAttendance';

const ATTENDANCE_NOT_SAVED_OFFLINE =
  'Attendance not saved: you are offline. Reconnect and save again.';
const ATTENDANCE_NOT_SAVED_CONNECTION_LOST =
  'Attendance not saved: the connection was lost. Reconnect and save again.';
// The server proved the register save rolled back; the same draft may be saved again.
const ATTENDANCE_NOT_SAVED_RETRYABLE =
  'Attendance not saved: the register was busy and nothing was recorded. Save again to retry.';

/** Idempotency key for one register save, shared by its record and entries POSTs. */
export type AttendanceSaveOptions = { idempotencyKey: string };

/**
 * One logical register save. A retry of the same draft reuses the key, so a
 * retry after a dropped response replays the first outcome instead of writing
 * again; a changed draft, or a successful save, starts a new key.
 */
type AttendanceSaveAttempt = { fingerprint: string; key: string };

function saveAttemptKey(
  attempt: { current: AttendanceSaveAttempt | null },
  fingerprint: string,
): string {
  if (attempt.current?.fingerprint !== fingerprint) {
    attempt.current = { fingerprint, key: crypto.randomUUID() };
  }
  return attempt.current.key;
}

export type AttendanceEntry = {
  student_id: string;
  status: string;
  remarks: string;
};

export type AttendanceConflictData = {
  local: Array<{
    student_id: string;
    status: string;
    remarks?: string | null;
    [key: string]: unknown;
  }>;
  server: Array<{
    student_id: string;
    status: string;
    remarks?: string | null;
    [key: string]: unknown;
  }>;
  description: string;
};

interface UseAttendanceConflictsOptions {
  classId: string | undefined;
  date: string;
  sessionId: string | undefined;
  attendance: AttendanceDraft;
  studentIds: string[];
  setAttendance: (att: AttendanceDraft) => void;
  existingSessions:
    | Array<{
        id: string;
        class_id: string;
        date: string;
        updated_at: string;
        attendance_entries?: Array<{
          student_id: string;
          status: string;
          notes?: string | null;
        }>;
      }>
    | undefined;
  createAttendanceSession: (
    data: CreateAttendanceInput,
    options?: AttendanceSaveOptions,
  ) => Promise<{ id: string; updated_at?: string }>;
  bulkUpsertAttendance: (
    records: AttendanceEntryInput[],
    options?: AttendanceSaveOptions,
  ) => Promise<unknown>;
  isOnline: boolean;
}

export function useAttendanceConflicts({
  classId,
  date,
  sessionId: initialSessionId,
  attendance,
  studentIds,
  setAttendance,
  existingSessions,
  createAttendanceSession,
  bulkUpsertAttendance,
  isOnline,
}: UseAttendanceConflictsOptions) {
  const [previousAttendance, setPreviousAttendance] =
    useState<AttendanceDraft>({});
  const [conflictDialogOpen, setConflictDialogOpen] = useState(false);
  const [conflictData, setConflictData] =
    useState<AttendanceConflictData | null>(null);
  const [sessionId, setSessionId] = useState<string | undefined>(
    initialSessionId,
  );
  const saveAttemptRef = useRef<AttendanceSaveAttempt | null>(null);

  if (initialSessionId !== undefined && initialSessionId !== sessionId) {
    setSessionId(initialSessionId);
  }

  const handleSave = useCallback(async () => {
    if (!classId) return;

    let markedEntries: ReturnType<typeof requireCompleteAttendanceEntries>;
    try {
      markedEntries = requireCompleteAttendanceEntries(attendance, studentIds);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Mark every student before saving attendance',
      );
      return;
    }

    setPreviousAttendance({ ...attendance });

    let currentSessionId = sessionId;

    const records = markedEntries.map((entry) => ({
      session_id: currentSessionId || 'pending',
      student_id: entry.student_id,
      status: entry.status,
      remarks: entry.remarks || null,
    }));

    if (!isOnline) {
      // LB-18: online-only. Nothing is queued; the user is told the save did not happen.
      toast.error(ATTENDANCE_NOT_SAVED_OFFLINE);
      return;
    }

    const attemptKey = saveAttemptKey(
      saveAttemptRef,
      JSON.stringify([classId, date, markedEntries]),
    );

    try {
      if (!currentSessionId) {
        const session = await createAttendanceSession(
          {
            class_id: classId,
            date,
            entries: [],
          },
          { idempotencyKey: `${attemptKey}:session` },
        );
        currentSessionId = session.id;
        setSessionId(session.id);
      }

      if (!currentSessionId) {
        throw new Error('Session ID is required but was not created');
      }

      const recordsWithSession = markedEntries.map(
        (entry) => ({
          attendance_record_id: currentSessionId!,
          student_id: entry.student_id,
          status: entry.status,
          ...(entry.remarks ? { notes: entry.remarks } : {}),
        }),
      );

      await bulkUpsertAttendance(recordsWithSession, {
        idempotencyKey: `${attemptKey}:entries`,
      });
      saveAttemptRef.current = null;

      toast.success('Attendance saved successfully', {
        action: {
          label: 'Undo',
          onClick: () => {
            setAttendance(previousAttendance);
            toast.info('Attendance reverted. Click Save again to confirm.');
          },
        },
      });
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      const errorCode =
        error && typeof error === 'object' && 'code' in error
          ? String(error.code)
          : undefined;
      const envelopeCode = (
        error as { response?: { data?: { error?: { code?: unknown } } } } | null
      )?.response?.data?.error?.code;
      if (envelopeCode === 'ATTENDANCE.REGISTER.NOT_SAVED_RETRYABLE') {
        toast.error(ATTENDANCE_NOT_SAVED_RETRYABLE);
      } else if (errorMessage?.includes('conflict') || errorCode === '23505') {
        setConflictData({
          local: records,
          server:
            existingSessions
              ?.find((s) => s.id === sessionId)
              ?.attendance_entries?.map(({ student_id, status, notes }) => ({
                student_id,
                status,
                remarks: notes ?? '',
              })) || [],
          description:
            'Attendance data was modified on the server. How would you like to resolve this?',
        });
        setConflictDialogOpen(true);
      } else if (!navigator.onLine || errorMessage?.includes('fetch')) {
        toast.error(ATTENDANCE_NOT_SAVED_CONNECTION_LOST);
      } else {
        toast.error('Failed to save attendance. Please try again.');
      }
    }
  }, [
    classId,
    attendance,
    studentIds,
    sessionId,
    isOnline,
    date,
    existingSessions,
    createAttendanceSession,
    bulkUpsertAttendance,
    previousAttendance,
    setAttendance,
  ]);

  const handleConflictResolution = useCallback(
    async (
      resolution: 'keep-mine' | 'keep-server' | 'merge',
      mergedData?: Array<{
        student_id: string;
        status: string;
        remarks?: string | null;
      }>,
    ) => {
      if (resolution === 'keep-server') {
        setConflictDialogOpen(false);
        window.location.reload();
      } else if (resolution === 'keep-mine') {
        try {
          await handleSave();
          setConflictDialogOpen(false);
        } catch {
          toast.error('Failed to save. Please try again.');
        }
      } else {
        if (!mergedData || mergedData.length === 0) {
          toast.error('The merged register is unavailable. Please try again.');
          return;
        }
        if (mergedData.some((entry) => !isMarkedAttendanceStatus(entry.status))) {
          toast.error('The merged register contains an invalid attendance status.');
          return;
        }
        const mergedAttendance: AttendanceDraft = {};
        for (const entry of mergedData) {
          if (!isMarkedAttendanceStatus(entry.status)) continue;
          mergedAttendance[entry.student_id] = {
            status: entry.status,
            remarks: entry.remarks ?? '',
          };
        }
        setAttendance(mergedAttendance);
        setConflictDialogOpen(false);
        toast.info('Merged changes. Review and save again if needed.');
      }
    },
    [handleSave, setAttendance],
  );

  return {
    sessionId,
    setSessionId,
    conflictDialogOpen,
    setConflictDialogOpen,
    conflictData,
    handleSave,
    handleConflictResolution,
  };
}
