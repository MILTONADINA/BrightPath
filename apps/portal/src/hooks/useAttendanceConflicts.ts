import { useState, useCallback } from 'react';
import { toast } from 'sonner';
import {
  type AttendanceDraft,
  isMarkedAttendanceStatus,
  requireCompleteAttendanceEntries,
} from '@/pages/attendance-marking-guard';
import { isAttendanceStatus, type AttendanceStatus } from '@/lib/constants/attendance';
import type { QueuedOperation } from '@/lib/offline/offlineQueue';

export type AttendanceEntry = {
  student_id: string;
  status: string;
  remarks: string;
};

export type AttendanceConflictData = {
  local: Array<{
    student_id: string;
    status: AttendanceStatus;
    remarks?: string | null;
    [key: string]: unknown;
  }>;
  server: Array<{
    student_id: string;
    status: AttendanceStatus;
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
  createAttendanceSession: (data: {
    class_id: string;
    date: string;
    entries: unknown[];
  }) => Promise<{ id: string; updated_at?: string }>;
  bulkUpsertAttendance: (records: unknown[]) => Promise<void>;
  isOnline: boolean;
  queueOperation: (
    op: Omit<QueuedOperation, 'id' | 'timestamp' | 'retries' | 'status'>,
  ) => void;
  pendingCount: number;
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
  queueOperation,
}: UseAttendanceConflictsOptions) {
  const [previousAttendance, setPreviousAttendance] =
    useState<AttendanceDraft>({});
  const [conflictDialogOpen, setConflictDialogOpen] = useState(false);
  const [conflictData, setConflictData] =
    useState<AttendanceConflictData | null>(null);
  const [sessionId, setSessionId] = useState<string | undefined>(
    initialSessionId,
  );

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

    // Queue one versioned SyncPushAttendanceDto. The backend derives the parent
    // record and upserts the explicitly marked roster under entries[].
    const observedSession = currentSessionId
      ? existingSessions?.find((candidate) => candidate.id === currentSessionId)
      : undefined;
    let observedBaseUpdatedAt = observedSession?.updated_at;

    const buildSyncRecord = () => {
      if (currentSessionId && !observedBaseUpdatedAt) {
        throw new Error(
          'Cannot queue an existing attendance register without its server version',
        );
      }
      return {
        id: currentSessionId ?? crypto.randomUUID(),
        class_id: classId,
        date,
        status: 'submitted' as const,
        ...(observedBaseUpdatedAt
          ? { _base_updated_at: observedBaseUpdatedAt }
          : {}),
        entries: markedEntries.map((entry) => ({
          student_id: entry.student_id,
          status: entry.status,
        })),
      };
    };

    if (!isOnline) {
      queueOperation({
        type: currentSessionId ? 'update' : 'create',
        table: 'attendance_records',
        data: buildSyncRecord(),
        conflictResolution: 'manual',
      });
      toast.success('Attendance saved offline', {
        description: "Changes will sync when you're back online",
      });
      return;
    }

    try {
      if (!currentSessionId) {
        const session = await createAttendanceSession({
          class_id: classId,
          date,
          entries: [],
        });
        currentSessionId = session.id;
        observedBaseUpdatedAt = session.updated_at;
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

      await bulkUpsertAttendance(recordsWithSession);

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
      if (errorMessage?.includes('conflict') || errorCode === '23505') {
        setConflictData({
          local: records,
          server:
            existingSessions
              ?.find((s) => s.id === sessionId)
              ?.attendance_entries?.flatMap(({ student_id, status, notes }) =>
                isAttendanceStatus(status)
                  ? [{ student_id, status, remarks: notes ?? '' }]
                  : [],
              ) || [],
          description:
            'Attendance data was modified on the server. How would you like to resolve this?',
        });
        setConflictDialogOpen(true);
      } else if (!navigator.onLine || errorMessage?.includes('fetch')) {
        queueOperation({
          type: currentSessionId ? 'update' : 'create',
          table: 'attendance_records',
          data: buildSyncRecord(),
          conflictResolution: 'manual',
        });
        toast.success('Network error - saved offline', {
          description: 'Changes will sync when connection is restored',
        });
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
    queueOperation,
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
