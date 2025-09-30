import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

type Activity = Database["public"]["Tables"]["activities"]["Row"];
type ActivityInsert = Database["public"]["Tables"]["activities"]["Insert"];

export interface ActivityWithDetails extends Activity {
  profiles: {
    full_name: string;
    avatar_url: string | null;
  } | null;
  students: {
    profiles: {
      full_name: string;
    };
  } | null;
  staff: {
    profiles: {
      full_name: string;
    };
  } | null;
}

// ============================================================================
// ACTIVITY FEED QUERIES
// ============================================================================

/**
 * Get activity feed for a school
 */
export function useActivityFeed(limit: number = 50) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["activity_feed", profile?.school_id, limit],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("activities")
        .select(`
          *,
          profiles!activities_created_by_fkey(
            full_name,
            avatar_url
          ),
          students(
            profiles(full_name)
          ),
          staff(
            profiles(full_name)
          )
        `)
        .eq("school_id", profile.school_id)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data as unknown as ActivityWithDetails[];
    },
    enabled: !!profile?.school_id,
  });
}

/**
 * Get activities by type
 */
export function useActivitiesByType(type: string, limit: number = 20) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["activities_by_type", profile?.school_id, type, limit],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("activities")
        .select(`
          *,
          profiles!activities_created_by_fkey(
            full_name,
            avatar_url
          )
        `)
        .eq("school_id", profile.school_id)
        .eq("type", type)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data as unknown as ActivityWithDetails[];
    },
    enabled: !!profile?.school_id && !!type,
  });
}

/**
 * Get recent activities (last 24 hours)
 */
export function useRecentActivities() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["recent_activities", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      const { data, error } = await supabase
        .from("activities")
        .select(`
          *,
          profiles!activities_created_by_fkey(
            full_name,
            avatar_url
          )
        `)
        .eq("school_id", profile.school_id)
        .gte("created_at", yesterday.toISOString())
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) throw error;
      return data as unknown as ActivityWithDetails[];
    },
    enabled: !!profile?.school_id,
  });
}

// ============================================================================
// ACTIVITY MUTATIONS
// ============================================================================

/**
 * Create activity
 */
export function useCreateActivity() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<ActivityInsert, "created_by" | "school_id">) => {
      const { data: result, error } = await supabase
        .from("activities")
        .insert({
          ...data,
          created_by: profile?.id!,
          school_id: profile?.school_id!,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity_feed"] });
      queryClient.invalidateQueries({ queryKey: ["recent_activities"] });
      queryClient.invalidateQueries({ queryKey: ["activities_by_type"] });
    },
  });
}

/**
 * Log student activity
 */
export function useLogStudentActivity() {
  const createActivity = useCreateActivity();

  return useMutation({
    mutationFn: async ({
      studentId,
      type,
      description,
      metadata,
    }: {
      studentId: string;
      type: string;
      description: string;
      metadata?: any;
    }) => {
      return createActivity.mutateAsync({
        type,
        description,
        student_id: studentId,
        metadata,
      });
    },
    onSuccess: () => {
      toast.success("Activity logged");
    },
    onError: (error: Error) => {
      toast.error(`Failed to log activity: ${error.message}`);
    },
  });
}

/**
 * Log staff activity
 */
export function useLogStaffActivity() {
  const createActivity = useCreateActivity();

  return useMutation({
    mutationFn: async ({
      staffId,
      type,
      description,
      metadata,
    }: {
      staffId: string;
      type: string;
      description: string;
      metadata?: any;
    }) => {
      return createActivity.mutateAsync({
        type,
        description,
        staff_id: staffId,
        metadata,
      });
    },
    onSuccess: () => {
      toast.success("Activity logged");
    },
    onError: (error: Error) => {
      toast.error(`Failed to log activity: ${error.message}`);
    },
  });
}

// ============================================================================
// ACTIVITY HELPERS
// ============================================================================

/**
 * Activity type definitions
 */
export const ACTIVITY_TYPES = {
  // Student activities
  STUDENT_ENROLLED: "student_enrolled",
  STUDENT_SUSPENDED: "student_suspended",
  STUDENT_ACTIVATED: "student_activated",
  STUDENT_GRADUATED: "student_graduated",
  
  // Academic activities
  ASSESSMENT_CREATED: "assessment_created",
  GRADES_RECORDED: "grades_recorded",
  GRADES_VERIFIED: "grades_verified",
  
  // Financial activities
  INVOICE_CREATED: "invoice_created",
  PAYMENT_RECEIVED: "payment_received",
  PAYMENT_FAILED: "payment_failed",
  
  // Attendance activities
  ATTENDANCE_MARKED: "attendance_marked",
  ATTENDANCE_SESSION_CREATED: "attendance_session_created",
  
  // Timetable activities
  TIMETABLE_SLOT_CREATED: "timetable_slot_created",
  TIMETABLE_SLOT_UPDATED: "timetable_slot_updated",
  
  // Staff activities
  STAFF_ADDED: "staff_added",
  STAFF_UPDATED: "staff_updated",
  TEACHER_ASSIGNED: "teacher_assigned",
  
  // System activities
  ACADEMIC_YEAR_CREATED: "academic_year_created",
  TERM_CREATED: "term_created",
  PROGRAM_CREATED: "program_created",
  CLASS_CREATED: "class_created",
  COURSE_CREATED: "course_created",
} as const;

/**
 * Get activity icon
 */
export function getActivityIcon(type: string): string {
  const iconMap: Record<string, string> = {
    [ACTIVITY_TYPES.STUDENT_ENROLLED]: "👤",
    [ACTIVITY_TYPES.STUDENT_SUSPENDED]: "⏸️",
    [ACTIVITY_TYPES.STUDENT_ACTIVATED]: "▶️",
    [ACTIVITY_TYPES.STUDENT_GRADUATED]: "🎓",
    [ACTIVITY_TYPES.ASSESSMENT_CREATED]: "📝",
    [ACTIVITY_TYPES.GRADES_RECORDED]: "📊",
    [ACTIVITY_TYPES.GRADES_VERIFIED]: "✅",
    [ACTIVITY_TYPES.INVOICE_CREATED]: "🧾",
    [ACTIVITY_TYPES.PAYMENT_RECEIVED]: "💰",
    [ACTIVITY_TYPES.PAYMENT_FAILED]: "❌",
    [ACTIVITY_TYPES.ATTENDANCE_MARKED]: "📅",
    [ACTIVITY_TYPES.ATTENDANCE_SESSION_CREATED]: "📋",
    [ACTIVITY_TYPES.TIMETABLE_SLOT_CREATED]: "⏰",
    [ACTIVITY_TYPES.TIMETABLE_SLOT_UPDATED]: "🔄",
    [ACTIVITY_TYPES.STAFF_ADDED]: "👨‍🏫",
    [ACTIVITY_TYPES.STAFF_UPDATED]: "✏️",
    [ACTIVITY_TYPES.TEACHER_ASSIGNED]: "📚",
    [ACTIVITY_TYPES.ACADEMIC_YEAR_CREATED]: "📅",
    [ACTIVITY_TYPES.TERM_CREATED]: "📆",
    [ACTIVITY_TYPES.PROGRAM_CREATED]: "🎯",
    [ACTIVITY_TYPES.CLASS_CREATED]: "🏫",
    [ACTIVITY_TYPES.COURSE_CREATED]: "📖",
  };
  
  return iconMap[type] || "📝";
}

/**
 * Get activity color
 */
export function getActivityColor(type: string): string {
  const colorMap: Record<string, string> = {
    [ACTIVITY_TYPES.STUDENT_ENROLLED]: "text-green-600",
    [ACTIVITY_TYPES.STUDENT_SUSPENDED]: "text-red-600",
    [ACTIVITY_TYPES.STUDENT_ACTIVATED]: "text-green-600",
    [ACTIVITY_TYPES.STUDENT_GRADUATED]: "text-blue-600",
    [ACTIVITY_TYPES.ASSESSMENT_CREATED]: "text-purple-600",
    [ACTIVITY_TYPES.GRADES_RECORDED]: "text-orange-600",
    [ACTIVITY_TYPES.GRADES_VERIFIED]: "text-green-600",
    [ACTIVITY_TYPES.INVOICE_CREATED]: "text-blue-600",
    [ACTIVITY_TYPES.PAYMENT_RECEIVED]: "text-green-600",
    [ACTIVITY_TYPES.PAYMENT_FAILED]: "text-red-600",
    [ACTIVITY_TYPES.ATTENDANCE_MARKED]: "text-indigo-600",
    [ACTIVITY_TYPES.ATTENDANCE_SESSION_CREATED]: "text-indigo-600",
    [ACTIVITY_TYPES.TIMETABLE_SLOT_CREATED]: "text-cyan-600",
    [ACTIVITY_TYPES.TIMETABLE_SLOT_UPDATED]: "text-cyan-600",
    [ACTIVITY_TYPES.STAFF_ADDED]: "text-pink-600",
    [ACTIVITY_TYPES.STAFF_UPDATED]: "text-pink-600",
    [ACTIVITY_TYPES.TEACHER_ASSIGNED]: "text-pink-600",
    [ACTIVITY_TYPES.ACADEMIC_YEAR_CREATED]: "text-gray-600",
    [ACTIVITY_TYPES.TERM_CREATED]: "text-gray-600",
    [ACTIVITY_TYPES.PROGRAM_CREATED]: "text-gray-600",
    [ACTIVITY_TYPES.CLASS_CREATED]: "text-gray-600",
    [ACTIVITY_TYPES.COURSE_CREATED]: "text-gray-600",
  };
  
  return colorMap[type] || "text-gray-600";
}

/**
 * Format activity description
 */
export function formatActivityDescription(activity: ActivityWithDetails): string {
  const { type, description, profiles, students, staff } = activity;
  
  let formatted = description;
  
  // Add user context
  if (profiles) {
    formatted = `${profiles.full_name}: ${formatted}`;
  }
  
  // Add student context
  if (students?.profiles) {
    formatted = `${formatted} (Student: ${students.profiles.full_name})`;
  }
  
  // Add staff context
  if (staff?.profiles) {
    formatted = `${formatted} (Staff: ${staff.profiles.full_name})`;
  }
  
  return formatted;
}
