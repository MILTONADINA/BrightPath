import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { backendApi } from '@/lib/backend-api';
import type { ActivityFeedItem } from '@/lib/api/activities';

// Re-export types from API
export type { ActivityFeedItem } from '@/lib/api/activities';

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
function transformActivity(activity: ActivityFeedItem): ActivityWithDetails {
  return {
    id: activity.id,
    type: activity.action,
    action: activity.action,
    entity_type: activity.entity_type,
    entity_id: activity.entity_id,
    created_at: activity.created_at,
    metadata:
      typeof activity.details === 'object' && activity.details !== null
        ? (activity.details as { description?: string; [key: string]: unknown })
        : null,
    profiles: null,
  };
}

function unwrapFeed(payload: unknown): ActivityFeedItem[] {
  if (Array.isArray(payload)) return payload as ActivityFeedItem[];
  const data = (payload as { data?: unknown })?.data;
  if (Array.isArray(data)) return data as ActivityFeedItem[];
  throw new Error('Invalid activity feed response');
}

async function fetchFeed(
  path: string,
  limit: number,
): Promise<ActivityFeedItem[]> {
  const { data } = await backendApi.get(path, { params: { limit, offset: 0 } });
  return unwrapFeed(data);
}

/**
 * Get recent activities
 */
export function useActivities(limit: number = 20) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ['activities', profile?.tenant_id, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const activities = await fetchFeed('/analytics/activity-feed', limit);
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
  limit: number = 10,
) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ['recent_teacher_activity', teacherId, limit],
    queryFn: async () => {
      if (!teacherId || !profile?.tenant_id) return [];
      const activities = await fetchFeed('/teacher/activity-feed', limit);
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
    queryKey: ['activities_by_type', type, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const activities = await fetchFeed('/analytics/activity-feed', limit);
      if (type && type !== 'all') {
        return activities
          .filter((activity) => activity.action === type)
          .map(transformActivity);
      }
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
    student_enrolled: '👨‍🎓',
    grades_recorded: '📝',
    grade_submitted: '📝',
    payment_received: '💰',
    attendance_marked: '✓',
    timetable_slot_created: '📅',
    staff_added: '👤',
  };
  return iconMap[type] || '📌';
}

/**
 * Get activity color (helper)
 */
export function getActivityColor(type: string): string {
  const colorMap: Record<string, string> = {
    student_enrolled: '#16a34a',
    grades_recorded: '#2563eb',
    grade_submitted: '#2563eb',
    payment_received: '#059669',
    attendance_marked: '#9333ea',
    timetable_slot_created: '#ea580c',
    staff_added: '#0891b2',
  };
  return colorMap[type] || '#4b5563';
}

/**
 * Format activity description (helper)
 */
export function formatActivityDescription(
  activity: ActivityWithDetails,
): string {
  const actor = activity.profiles?.full_name || 'Someone';
  const action = activity.action.replace(/_/g, ' ');

  return `${actor} ${action}`;
}
