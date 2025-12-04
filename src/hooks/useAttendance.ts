import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

type AttendanceSession = Database["public"]["Tables"]["attendance_sessions"]["Row"];
type AttendanceSessionInsert = Database["public"]["Tables"]["attendance_sessions"]["Insert"];
type AttendanceRecord = Database["public"]["Tables"]["attendance_records"]["Row"];
type AttendanceRecordInsert = Database["public"]["Tables"]["attendance_records"]["Insert"];

export interface AttendanceSessionWithDetails extends AttendanceSession {
  class_sections: {
    name: string;
    programs: {
      name: string;
    } | null;
  } | null;
  courses: {
    name: string;
    code: string;
  } | null;
  _count?: {
    records: number;
    present: number;
    absent: number;
    late: number;
  };
}

export interface AttendanceRecordWithDetails extends AttendanceRecord {
  students: {
    admission_number: string;
    profiles: {
      full_name: string;
    } | null;
  } | null;
  remarks?: string | null;
}

// ============================================================================
// ATTENDANCE SESSIONS
// ============================================================================

/**
 * Get attendance sessions for a school
 */
export function useAttendanceSessions(
  classSectionId?: string,
  date?: string
) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["attendance_sessions", profile?.tenant_id, profile?.school_id, classSectionId, date],
    queryFn: async () => {
      if (!profile?.school_id || !profile?.tenant_id) return [];

      // Get sessions directly instead of using RPC (which may not exist)
      let query = supabase
        .from("attendance_sessions")
        .select(`
          *,
          class_sections!inner(
            name,
            programs!inner(
              school_id,
              name
            )
          ),
          courses(name, code)
        `)
        .eq("tenant_id", profile.tenant_id)
        .eq("class_sections.programs.school_id", profile.school_id);

      if (classSectionId) {
        query = query.eq("class_section_id", classSectionId);
      }

      if (date) {
        query = query.eq("date", date);
      }

      const { data: sessions, error } = await query.order("date", { ascending: false });

      if (error) throw error;

      // Get counts for each session
      const sessionsWithCounts = await Promise.all(
        (sessions || []).map(async (session) => {
          const { data: records } = await supabase
            .from("attendance_records")
            .select("status")
            .eq("tenant_id", profile.tenant_id)
            .eq("session_id", session.id);

          const totalRecords = records?.length || 0;
          const present = records?.filter(r => r.status === "present").length || 0;
          const absent = records?.filter(r => r.status === "absent").length || 0;
          const late = records?.filter(r => r.status === "late").length || 0;

          return {
            ...session,
            _count: {
              records: totalRecords,
              present,
              absent,
              late,
            },
          } as AttendanceSessionWithDetails;
        })
      );

      return sessionsWithCounts;
    },
    enabled: !!profile?.school_id,
  });
}

/**
 * Get single attendance session
 */
export function useAttendanceSession(sessionId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["attendance_session", sessionId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data, error } = await supabase
        .from("attendance_sessions")
        .select(`
          *,
          class_sections(
            name,
            capacity,
            programs(name, level)
          ),
          courses(name, code)
        `)
        .eq("id", sessionId)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Attendance session not found");
      return data;
    },
    enabled: !!sessionId && !!profile?.tenant_id,
  });
}

/**
 * Create attendance session
 */
export function useCreateAttendanceSession() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<AttendanceSessionInsert, "taken_by" | "tenant_id" | "school_id">) => {
      if (!profile?.id || !profile?.tenant_id || !profile?.school_id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "create", "attendance");

      const { data: result, error } = await supabase
        .from("attendance_sessions")
        .insert({
          ...data,
          taken_by: profile.id,
          tenant_id: profile.tenant_id,
          school_id: profile.school_id,
        })
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Failed to create attendance session");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_attendance_session",
        entity_type: "attendance_session",
        entity_id: result.id,
        description: `Attendance session created for class ${data.class_section_id}`,
        metadata: {
          class_section_id: data.class_section_id,
          date: data.date,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance_sessions"] });
      toast.success("Attendance session created");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create session: ${error.message}`);
    },
  });
}

/**
 * Delete attendance session
 */
export function useDeleteAttendanceSession() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "delete", "attendance_sessions", id);

      // Get session data before deletion for audit
      const { data: session } = await supabase
        .from("attendance_sessions")
        .select("class_section_id, date")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { error } = await supabase
        .from("attendance_sessions")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "delete_attendance_session",
        entity_type: "attendance_session",
        entity_id: id,
        description: `Attendance session deleted for class ${session?.class_section_id} on ${session?.date}`,
        metadata: {
          class_section_id: session?.class_section_id,
          date: session?.date,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance_sessions"] });
      toast.success("Attendance session deleted");
    },
    onError: (error) => {
      toast.error(`Failed to delete session: ${error.message}`);
    },
  });
}

// ============================================================================
// ATTENDANCE RECORDS
// ============================================================================

/**
 * Get attendance records for a session
 */
export function useAttendanceRecords(sessionId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["attendance_records", sessionId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("attendance_records")
        .select(`
          *,
          students(
            admission_number,
            profiles(full_name)
          )
        `)
        .eq("session_id", sessionId)
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: true });

      if (error) throw error;
      return (data || []) as AttendanceRecordWithDetails[];
    },
    enabled: !!sessionId && !!profile?.tenant_id,
  });
}

/**
 * Get student's attendance history
 */
export function useStudentAttendance(studentId: string, startDate?: string, endDate?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student_attendance", studentId, profile?.tenant_id, startDate, endDate],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      let query = supabase
        .from("attendance_records")
        .select(`
          *,
          attendance_sessions(
            date,
            session_type,
            class_sections(name),
            courses(name, code)
          )
        `)
        .eq("student_id", studentId)
        .eq("tenant_id", profile.tenant_id);

      if (startDate) {
        query = query.gte("attendance_sessions.date", startDate);
      }

      if (endDate) {
        query = query.lte("attendance_sessions.date", endDate);
      }

      const { data, error } = await query.order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!studentId,
  });
}

/**
 * Bulk create/update attendance records
 */
export function useBulkUpsertAttendance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (records: Omit<AttendanceRecordInsert, "tenant_id">[]) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();

      if (!profile) throw new Error("Profile not found");

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(user.id, "create", "attendance");

      const recordsWithTenant = records.map(r => ({
        ...r,
        tenant_id: profile.tenant_id,
      }));

      const { data, error } = await supabase
        .from("attendance_records")
        .upsert(recordsWithTenant, {
          onConflict: "session_id,student_id",
        })
        .select();

      if (error) throw error;

      // Log audit event for bulk attendance operation
      if (data && data.length > 0) {
        const { logAuditEvent } = await import("@/lib/audit/auditLogger");
        await logAuditEvent({
          action: "bulk_upsert_attendance",
          entity_type: "attendance_record",
          description: `Bulk upserted ${data.length} attendance record(s) for session ${records[0]?.session_id || 'unknown'}`,
          metadata: {
            record_count: data.length,
            session_id: records[0]?.session_id,
            student_ids: records.map(r => r.student_id),
          },
          user_id: user.id,
          tenant_id: profile.tenant_id,
        }).catch(async (err) => {
          // Don't fail the operation if audit logging fails
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error("Failed to log audit event:", err);
        });
      }

      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["attendance_records"] });
      queryClient.invalidateQueries({ queryKey: ["attendance_sessions"] });
      queryClient.invalidateQueries({ queryKey: ["attendance_stats"] });
      toast.success(`Attendance saved for ${data.length} student(s)`);
    },
    onError: (error: Error) => {
      toast.error(`Failed to save attendance: ${error.message}`);
    },
  });
}

/**
 * Update single attendance record
 */
export function useUpdateAttendanceRecord() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      id,
      status,
      remarks,
    }: {
      id: string;
      status: "present" | "absent" | "late" | "excused";
      remarks?: string;
    }) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      const { error } = await supabase
        .from("attendance_records")
        .update({ status, remarks: remarks || null })
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance_records"] });
      queryClient.invalidateQueries({ queryKey: ["attendance_stats"] });
      toast.success("Attendance updated");
    },
    onError: (error) => {
      toast.error(`Failed to update: ${error.message}`);
    },
  });
}

// ============================================================================
// STATISTICS
// ============================================================================

/**
 * Get attendance statistics for a student
 */
export function useStudentAttendanceStats(studentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["attendance_stats", "student", studentId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data: records, error } = await supabase
        .from("attendance_records")
        .select("status")
        .eq("student_id", studentId)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      const total = records.length;
      const present = records.filter((r) => r.status === "present").length;
      const absent = records.filter((r) => r.status === "absent").length;
      const late = records.filter((r) => r.status === "late").length;
      const excused = records.filter((r) => r.status === "excused").length;

      const attendanceRate = total > 0 ? (present / total) * 100 : 0;

      return {
        total,
        present,
        absent,
        late,
        excused,
        attendanceRate: Math.round(attendanceRate * 100) / 100,
      };
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

/**
 * Get attendance statistics for a class
 */
export function useClassAttendanceStats(classSectionId: string, date?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["attendance_stats", "class", classSectionId, profile?.tenant_id, date],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      // Get sessions for this class
      let sessionsQuery = supabase
        .from("attendance_sessions")
        .select("id")
        .eq("tenant_id", profile.tenant_id)
        .eq("class_section_id", classSectionId);

      if (date) {
        sessionsQuery = sessionsQuery.eq("date", date);
      }

      const { data: sessions, error: sessionsError } = await sessionsQuery;

      if (sessionsError) throw sessionsError;

      if (!sessions || sessions.length === 0) {
        return {
          totalSessions: 0,
          totalRecords: 0,
          present: 0,
          absent: 0,
          late: 0,
          excused: 0,
          attendanceRate: 0,
        };
      }

      // Get all records for these sessions
      const sessionIds = sessions.map((s) => s.id);
      const { data: records, error: recordsError } = await supabase
        .from("attendance_records")
        .select("status")
        .eq("tenant_id", profile.tenant_id)
        .in("session_id", sessionIds);

      if (recordsError) throw recordsError;

      const total = records?.length || 0;
      const present = records?.filter((r) => r.status === "present").length || 0;
      const absent = records?.filter((r) => r.status === "absent").length || 0;
      const late = records?.filter((r) => r.status === "late").length || 0;
      const excused = records?.filter((r) => r.status === "excused").length || 0;

      const attendanceRate = total > 0 ? (present / total) * 100 : 0;

      return {
        totalSessions: sessions.length,
        totalRecords: total,
        present,
        absent,
        late,
        excused,
        attendanceRate: Math.round(attendanceRate * 100) / 100,
      };
    },
    enabled: !!classSectionId && !!profile?.tenant_id,
  });
}

/**
 * Get overall attendance statistics for school
 */
export function useSchoolAttendanceStats(date?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["attendance_stats", "school", profile?.tenant_id, profile?.school_id, date],
    queryFn: async () => {
      if (!profile?.school_id || !profile?.tenant_id) return null;

      // Get today's sessions
      // Get class sections for this school first
      const { data: classSections } = await supabase
        .from("class_sections")
        .select("id, programs!inner(school_id)")
        .eq("programs.school_id", profile.school_id);

      if (!classSections || classSections.length === 0) {
        return {
          totalSessions: 0,
          totalStudents: 0,
          present: 0,
          absent: 0,
          late: 0,
          attendanceRate: 0,
        };
      }

      const classSectionIds = classSections.map(cs => cs.id);

      let sessionsQuery = supabase
        .from("attendance_sessions")
        .select("id")
        .eq("tenant_id", profile.tenant_id)
        .in("class_section_id", classSectionIds);

      if (date) {
        sessionsQuery = sessionsQuery.eq("date", date);
      } else {
        const today = new Date().toISOString().split("T")[0];
        sessionsQuery = sessionsQuery.eq("date", today);
      }

      const { data: sessions, error: sessionsError } = await sessionsQuery;

      if (sessionsError) throw sessionsError;

      if (!sessions || sessions.length === 0) {
        return {
          totalSessions: 0,
          totalStudents: 0,
          present: 0,
          absent: 0,
          late: 0,
          attendanceRate: 0,
        };
      }

      // Get records for today's sessions
      const sessionIds = sessions.map((s) => s.id);
      const { data: records, error: recordsError } = await supabase
        .from("attendance_records")
        .select("status")
        .eq("tenant_id", profile.tenant_id)
        .in("session_id", sessionIds);

      if (recordsError) throw recordsError;

      const total = records?.length || 0;
      const present = records?.filter((r) => r.status === "present").length || 0;
      const absent = records?.filter((r) => r.status === "absent").length || 0;
      const late = records?.filter((r) => r.status === "late").length || 0;

      const attendanceRate = total > 0 ? (present / total) * 100 : 0;

      return {
        totalSessions: sessions.length,
        totalStudents: total,
        present,
        absent,
        late,
        attendanceRate: Math.round(attendanceRate * 100) / 100,
      };
    },
    enabled: !!profile?.school_id && !!profile?.tenant_id,
  });
}

/**
 * Get attendance statistics for a specific teacher
 */
export function useTeacherAttendanceStats(teacherId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["teacher_attendance_stats", teacherId, profile?.tenant_id],
    queryFn: async () => {
      if (!teacherId || !profile?.tenant_id) return null;

      // Get sessions where this teacher is assigned
      const { data: sessions, error: sessionsError } = await supabase
        .from("attendance_sessions")
        .select("id, date")
        .eq("tenant_id", profile.tenant_id)
        .eq("teacher_id", teacherId)
        .gte("date", new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split("T")[0])
        .order("date", { ascending: false });

      if (sessionsError) throw sessionsError;

      if (!sessions || sessions.length === 0) {
        return {
          totalSessions: 0,
          pendingSessions: 0,
          markedSessions: 0,
          attendanceRate: 0,
        };
      }

      const today = new Date().toISOString().split("T")[0];

      // Count sessions that need marking (today's sessions without records)
      const { data: todaySessions } = await supabase
        .from("attendance_sessions")
        .select("id")
        .eq("tenant_id", profile.tenant_id)
        .eq("teacher_id", teacherId)
        .eq("date", today);

      const todaySessionIds = todaySessions?.map(s => s.id) || [];
      const { data: todayRecords } = await supabase
        .from("attendance_records")
        .select("session_id")
        .eq("tenant_id", profile.tenant_id)
        .in("session_id", todaySessionIds)
        .limit(1);

      const pendingSessions = todaySessionIds.length - ((todayRecords && todayRecords.length > 0) ? 1 : 0);

      return {
        totalSessions: sessions.length,
        pendingSessions: Math.max(0, pendingSessions),
        markedSessions: sessions.length - pendingSessions,
        attendanceRate: sessions.length > 0 ? ((sessions.length - pendingSessions) / sessions.length) * 100 : 0,
      };
    },
    enabled: !!teacherId && !!profile?.tenant_id,
  });
}
