/**
 * Attendance conflict detection and resolution logic
 * Extracted from MarkAttendance page for component size management
 */

import { useState, useCallback } from "react";
import { toast } from "sonner";

export type AttendanceEntry = {
  student_id: string;
  status: string;
  remarks: string;
};

export type AttendanceConflictData = {
  local: Array<{ student_id: string; status: string; [key: string]: unknown }>;
  server: Array<{ student_id: string; status: string; [key: string]: unknown }>;
  description: string;
};

interface UseAttendanceConflictsOptions {
  classId: string | undefined;
  date: string;
  sessionType: string;
  sessionId: string | undefined;
  attendance: Record<string, { status: string; remarks: string }>;
  setAttendance: (att: Record<string, { status: string; remarks: string }>) => void;
  existingSessions: Array<{
    id: string;
    session_type: string;
    attendance_entries?: Array<{ student_id: string; status: string; remarks?: string | null }>;
  }> | undefined;
  createAttendanceSession: (data: {
    class_id: string;
    date: string;
    entries: unknown[];
  }) => Promise<{ id: string }>;
  bulkUpsertAttendance: (records: unknown[]) => Promise<void>;
  isOnline: boolean;
  queueOperation: (op: { type: string; table: string; data: unknown }) => void;
  pendingCount: number;
}

export function useAttendanceConflicts({
  classId,
  date,
  sessionType,
  sessionId: initialSessionId,
  attendance,
  setAttendance,
  existingSessions,
  createAttendanceSession,
  bulkUpsertAttendance,
  isOnline,
  queueOperation,
}: UseAttendanceConflictsOptions) {
  const [previousAttendance, setPreviousAttendance] = useState<
    Record<string, { status: string; remarks: string }>
  >({});
  const [conflictDialogOpen, setConflictDialogOpen] = useState(false);
  const [conflictData, setConflictData] = useState<AttendanceConflictData | null>(null);
  const [sessionId, setSessionId] = useState<string | undefined>(initialSessionId);

  // Sync sessionId when prop changes
  if (initialSessionId !== undefined && initialSessionId !== sessionId) {
    setSessionId(initialSessionId);
  }

  const handleSave = useCallback(async () => {
    if (!classId) return;

    setPreviousAttendance({ ...attendance });

    let currentSessionId = sessionId;

    const records = Object.entries(attendance).map(([studentId, data]) => ({
      session_id: currentSessionId || "pending",
      student_id: studentId,
      status: data.status as "present" | "absent" | "late" | "excused",
      remarks: data.remarks || null,
    }));

    if (!isOnline) {
      if (!currentSessionId) {
        queueOperation({
          type: "create",
          table: "attendance_sessions",
          data: { class_id: classId, date, session_type: sessionType },
        });
      }
      queueOperation({
        type: "create",
        table: "attendance_records",
        data: records,
      });
      toast.success("Attendance saved offline", {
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
        setSessionId(session.id);
      }

      if (!currentSessionId) {
        throw new Error("Session ID is required but was not created");
      }

      const recordsWithSession = records.map((r) => ({
        ...r,
        attendance_record_id: currentSessionId!,
      }));

      await bulkUpsertAttendance(recordsWithSession);

      toast.success("Attendance saved successfully", {
        action: {
          label: "Undo",
          onClick: () => {
            setAttendance(previousAttendance);
            toast.info("Attendance reverted. Click Save again to confirm.");
          },
        },
      });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorCode =
        error && typeof error === "object" && "code" in error
          ? String(error.code)
          : undefined;
      if (errorMessage?.includes("conflict") || errorCode === "23505") {
        setConflictData({
          local: records,
          server:
            existingSessions?.find((s) => s.id === sessionId)?.attendance_entries || [],
          description:
            "Attendance data was modified on the server. How would you like to resolve this?",
        });
        setConflictDialogOpen(true);
      } else if (!navigator.onLine || errorMessage?.includes("fetch")) {
        queueOperation({
          type: "create",
          table: "attendance_records",
          data: records,
        });
        toast.success("Network error - saved offline", {
          description: "Changes will sync when connection is restored",
        });
      } else {
        toast.error("Failed to save attendance. Please try again.");
      }
    }
  }, [
    classId,
    attendance,
    sessionId,
    isOnline,
    date,
    sessionType,
    existingSessions,
    createAttendanceSession,
    bulkUpsertAttendance,
    queueOperation,
    previousAttendance,
    setAttendance,
  ]);

  const handleConflictResolution = useCallback(
    async (resolution: "keep-mine" | "keep-server" | "merge") => {
      setConflictDialogOpen(false);

      if (resolution === "keep-server") {
        window.location.reload();
      } else if (resolution === "keep-mine") {
        try {
          await handleSave();
        } catch {
          toast.error("Failed to save. Please try again.");
        }
      } else {
        toast.info("Merged changes. Review and save again if needed.");
      }
    },
    [handleSave]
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
