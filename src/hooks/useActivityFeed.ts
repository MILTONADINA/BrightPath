import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Database } from "@/integrations/supabase/types";

interface Activity {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string | null;
  tenant_id: string;
  user_id: string;
}

interface ActivityWithProfile extends Activity {
  profiles: {
    full_name: string | null;
    avatar_url: string | null;
  } | null;
}

export interface ActivityWithDetails {
  id: string;
  type: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: {
    description?: string;
    [key: string]: unknown;
  } | null;
  created_at: string | null;
  profiles: {
    full_name: string | null;
    avatar_url: string | null;
  } | null;
}

/**
 * Get recent activities
 */
export function useActivities(limit: number = 20) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["activities", profile?.tenant_id, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("activities")
        .select(
          `
          id,
          action,
          entity_type,
          entity_id,
          metadata,
          created_at,
          tenant_id,
          user_id
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;

      return ((data as unknown as Activity[]) || []).map(
        (activity: Activity): ActivityWithDetails => ({
          id: activity.id,
          type: activity.action,
          action: activity.action,
          entity_type: activity.entity_type,
          entity_id: activity.entity_id,
          created_at: activity.created_at,
          metadata:
            typeof activity.metadata === "object" && activity.metadata !== null
              ? (activity.metadata as {
                  description?: string;
                  [key: string]: unknown;
                })
              : null,
          profiles: null,
        })
      );
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Get recent activities for a teacher
 */
export function useRecentTeacherActivity(
  teacherId: string,
  limit: number = 10
) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["recent_teacher_activity", teacherId, limit],
    queryFn: async () => {
      if (!teacherId || !profile?.tenant_id) return [];

      // Get activities related to this teacher (grades, attendance, assessments)
      const { data, error } = await supabase
        .from("activities")
        .select(
          `
          id,
          action,
          entity_type,
          entity_id,
          metadata,
          created_at,
          tenant_id,
          user_id,
          profiles:created_by(
            full_name,
            avatar_url
          )
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .or(`entity_id.eq.${teacherId},metadata->>teacher_id.eq.${teacherId}`)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;

      return ((data as unknown as ActivityWithProfile[]) || []).map(
        (activity: ActivityWithProfile): ActivityWithDetails => ({
          id: activity.id,
          type: activity.action,
          action: activity.action,
          entity_type: activity.entity_type,
          entity_id: activity.entity_id,
          created_at: activity.created_at,
          metadata:
            typeof activity.metadata === "object" && activity.metadata !== null
              ? (activity.metadata as {
                  description?: string;
                  [key: string]: unknown;
                })
              : null,
          profiles: activity.profiles
            ? {
                full_name: activity.profiles.full_name,
                avatar_url: activity.profiles.avatar_url,
              }
            : null,
        })
      );
    },
    enabled: !!teacherId && !!profile?.tenant_id,
  });
}

/**
 * Get activities by type
 */
export function useActivitiesByType(type: string, limit: number = 20) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["activities_by_type", type, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("activities")
        .select(
          `
          id,
          action,
          entity_type,
          entity_id,
          metadata,
          created_at,
          tenant_id,
          user_id
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .eq("action", type)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;

      return ((data as unknown as Activity[]) || []).map(
        (activity: Activity): ActivityWithDetails => ({
          id: activity.id,
          type: activity.action,
          action: activity.action,
          entity_type: activity.entity_type,
          entity_id: activity.entity_id,
          created_at: activity.created_at,
          metadata:
            typeof activity.metadata === "object" && activity.metadata !== null
              ? (activity.metadata as {
                  description?: string;
                  [key: string]: unknown;
                })
              : null,
          profiles: null,
        })
      );
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Get recent activities
 */
export function useRecentActivities() {
  return useActivities(20);
}

/**
 * Get activity icon (helper)
 */
export function getActivityIcon(type: string): string {
  const iconMap: Record<string, string> = {
    student_enrolled: "👨‍🎓",
    grades_recorded: "📝",
    grade_submitted: "📝",
    payment_received: "💰",
    attendance_marked: "✓",
    timetable_slot_created: "📅",
    staff_added: "👤",
  };
  return iconMap[type] || "📌";
}

/**
 * Get activity color (helper)
 */
export function getActivityColor(type: string): string {
  const colorMap: Record<string, string> = {
    student_enrolled: "text-green-600",
    grades_recorded: "text-blue-600",
    grade_submitted: "text-blue-600",
    payment_received: "text-emerald-600",
    attendance_marked: "text-purple-600",
    timetable_slot_created: "text-orange-600",
    staff_added: "text-cyan-600",
  };
  return colorMap[type] || "text-gray-600";
}

/**
 * Format activity description (helper)
 */
export function formatActivityDescription(
  activity: ActivityWithDetails
): string {
  const actor = activity.profiles?.full_name || "Someone";
  const action = activity.action.replace(/_/g, " ");

  return `${actor} ${action}`;
}
