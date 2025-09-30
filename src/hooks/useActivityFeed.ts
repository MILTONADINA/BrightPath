import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";

// Note: Activities table doesn't exist yet - returning mock data
export interface ActivityWithDetails {
  id: string;
  type: string;
  description: string;
  metadata: any;
  created_at: string;
  profiles: {
    full_name: string;
    avatar_url: string | null;
  } | null;
}

/**
 * Get recent activities (placeholder - returns empty until activities table is created)
 */
export function useActivities(limit: number = 20) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["activities", profile?.tenant_id, limit],
    queryFn: async () => {
      // TODO: Implement when activities table is created
      return [] as ActivityWithDetails[];
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Get activities by type (placeholder)
 */
export function useActivitiesByType(type: string, limit: number = 20) {
  return useQuery({
    queryKey: ["activities_by_type", type, limit],
    queryFn: async () => {
      return [] as ActivityWithDetails[];
    },
  });
}

/**
 * Get recent activities (placeholder)
 */
export function useRecentActivities() {
  return useQuery({
    queryKey: ["recent_activities"],
    queryFn: async () => {
      return [] as ActivityWithDetails[];
    },
  });
}

/**
 * Get activity icon (helper)
 */
export function getActivityIcon(type: string): string {
  const iconMap: Record<string, string> = {
    student_enrolled: "user-plus",
    grade_submitted: "file-text",
    payment_received: "dollar-sign",
    attendance_marked: "check-circle",
    exam_scheduled: "calendar",
  };
  return iconMap[type] || "activity";
}

/**
 * Get activity color (helper)
 */
export function getActivityColor(type: string): string {
  const colorMap: Record<string, string> = {
    student_enrolled: "text-green-600",
    grade_submitted: "text-blue-600",
    payment_received: "text-emerald-600",
    attendance_marked: "text-purple-600",
    exam_scheduled: "text-orange-600",
  };
  return colorMap[type] || "text-gray-600";
}

/**
 * Format activity description (helper)
 */
export function formatActivityDescription(activity: ActivityWithDetails): string {
  return activity.description;
}
