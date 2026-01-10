import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import * as activitiesApi from "@/lib/api/activities";

// Re-export types from API
export type { ActivityFeedItem } from "@/lib/api/activities";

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

// Transform API activity to ActivityWithDetails format
function transformActivity(activity: activitiesApi.ActivityFeedItem): ActivityWithDetails {
  return {
    id: activity.id,
    type: activity.action,
    action: activity.action,
    entity_type: activity.entity_type,
    entity_id: activity.entity_id,
    created_at: activity.created_at,
    metadata:
      typeof activity.metadata === "object" && activity.metadata !== null
        ? (activity.metadata as { description?: string; [key: string]: unknown })
        : null,
    profiles: activity.profiles || null,
  };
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
      const activities = await activitiesApi.fetchActivityFeed(profile.tenant_id, limit);
      return activities.map(transformActivity);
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
      const activities = await activitiesApi.fetchTeacherActivityFeed(
        profile.tenant_id,
        teacherId,
        limit
      );
      return activities.map(transformActivity);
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
      const activities = await activitiesApi.fetchActivitiesByType(
        profile.tenant_id,
        type,
        limit
      );
      return activities.map(transformActivity);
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
