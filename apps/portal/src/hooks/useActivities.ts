/**
 * Extra-Curricular Activities Hooks - MIGRATED TO BACKEND API
 * Managing clubs, sports, and student activities
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { prodConsole } from '@/lib/production-logger';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

interface ApiError {
    response?: { status?: number };
    message?: string;
}

interface SessionData {
    session_date: string;
    start_time?: string;
    end_time?: string;
    location?: string;
    notes?: string;
}

// Backend API response types
interface Activity {
    id: string;
    activity_name: string;
    activity_type: string;
    description?: string;
    coordinator_id?: string;
    max_participants?: number;
    start_date?: string;
    end_date?: string;
    meeting_schedule?: string;
    location?: string;
    requirements?: string;
    status: 'active' | 'inactive' | 'completed' | 'cancelled';
    created_at: string;
    updated_at: string;
    tenant_id: string;
    _count?: {
        activity_participation: number;
        activity_sessions: number;
    };
    coordinator?: {
        id: string;
        first_name: string;
        last_name: string;
    };
}

interface _ActivityInsert {
    activity_name: string;
    activity_type: string;
    description?: string;
    coordinator_id?: string;
    max_participants?: number;
    start_date?: string;
    end_date?: string;
    meeting_schedule?: string;
    location?: string;
    requirements?: string;
    status?: 'active' | 'inactive' | 'completed' | 'cancelled';
}

interface Participant {
    id: string;
    activity_id: string;
    student_id: string;
    role: string;
    status: 'active' | 'inactive';
    joined_date: string;
    left_date?: string;
    tenant_id: string;
}

export interface CreateActivityInput {
    activity_name: string;
    activity_type: Activity['activity_type'];
    description?: string;
    coordinator_id?: string;
    meeting_schedule?: string;
    location?: string;
    max_participants?: number;
    status?: 'active' | 'inactive';
}

export type UpdateActivityInput = Partial<CreateActivityInput>;

// ============================================================================
// ACTIVITIES QUERIES
// ============================================================================

export const useActivities = (type?: string) => {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['extra-curricular-activities', profile?.tenant_id, type],
        queryFn: async (): Promise<Activity[]> => {
            if (!profile?.tenant_id) {
                return [];
            }
            
            try {
                // Build query parameters
                const params = new URLSearchParams();
                if (type) params.append('category', type);

                const response = await backendApi.get<Activity[]>(`/activities?${params.toString()}`);
                return response.data || [];
            } catch (error) {
                prodConsole.error('Failed to fetch activities:', error);
                throw error;
            }
        },
        enabled: !!profile?.tenant_id,
    });
};

export const useActivity = (id: string) => {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['extra-curricular-activity', id, profile?.tenant_id],
        queryFn: async (): Promise<Activity | null> => {
            if (!profile?.tenant_id || !id) {
                return null;
            }
            
            try {
                const response = await backendApi.get<Activity>(`/activities/${id}`);
                return response.data;
            } catch (error: unknown) {
                const apiError = error as ApiError;
                if (apiError.response?.status === 404) {
                    return null;
                }
                prodConsole.error('Failed to fetch activity:', error);
                throw error;
            }
        },
        enabled: !!id && !!profile?.tenant_id,
    });
};

// ============================================================================
// ACTIVITIES MUTATIONS
// ============================================================================

export const useCreateActivity = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();
    
    return useMutation({
        mutationFn: async (input: CreateActivityInput): Promise<Activity> => {
            if (!profile?.id || !profile?.tenant_id) {
                throw new Error('Not authenticated');
            }
            
            await requirePermission(profile.id, "create", "extra_curricular_activities");
            
            const response = await backendApi.post<Activity>('/activities', input);
            
            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "activity.created",
                entityType: "activity",
                entityId: response.data.id,
                details: { name: input.activity_name, type: input.activity_type },
            });
            
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['extra-curricular-activities'] });
            toast.success('Activity created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create activity: ${error.message}`);
        },
    });
};

export const useUpdateActivity = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();
    
    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: UpdateActivityInput }): Promise<Activity> => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
            
            await requirePermission(profile.id, "update", "extra_curricular_activities", id);
            
            const response = await backendApi.patch<Activity>(`/activities/${id}`, data);
            
            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "activity.updated",
                entityType: "activity",
                entityId: id,
                details: { updates: Object.keys(data) },
            });
            
            return response.data;
        },
        onSuccess: (result) => {
            queryClient.invalidateQueries({ queryKey: ['extra-curricular-activities'] });
            queryClient.invalidateQueries({ queryKey: ['extra-curricular-activity', result.id] });
            toast.success('Activity updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update activity: ${error.message}`);
        },
    });
};

export const useDeleteActivity = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();
    
    return useMutation({
        mutationFn: async (id: string): Promise<{ id: string }> => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
            
            await requirePermission(profile.id, "delete", "extra_curricular_activities", id);
            
            await backendApi.delete(`/activities/${id}`);
            
            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "activity.deleted",
                entityType: "activity",
                entityId: id,
                details: { deleted: true },
            });
            
            return { id };
        },
        onSuccess: (result) => {
            queryClient.invalidateQueries({ queryKey: ['extra-curricular-activities'] });
            queryClient.invalidateQueries({ queryKey: ['extra-curricular-activity', result.id] });
            toast.success('Activity deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete activity: ${error.message}`);
        },
    });
};

// ============================================================================
// PARTICIPATION MANAGEMENT
// ============================================================================

export const useEnrollStudent = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();
    
    return useMutation({
        mutationFn: async ({ 
            activityId, 
            studentId, 
            role 
        }: { 
            activityId: string; 
            studentId: string; 
            role?: string; 
        }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
            
            await requirePermission(profile.id, "create", "activity_participation");
            
            const response = await backendApi.post(`/activities/${activityId}/enroll`, {
                studentId,
                role,
            });
            
            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "activity.student_enrolled",
                entityType: "activity_participation",
                entityId: response.data?.id,
                details: { activityId, studentId },
            });
            
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['extra-curricular-activities'] });
            queryClient.invalidateQueries({ queryKey: ['activity-participation'] });
            toast.success('Student enrolled successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to enroll student: ${error.message}`);
        },
    });
};

export const useUnenrollStudent = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();
    
    return useMutation({
        mutationFn: async (participationId: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
            
            await requirePermission(profile.id, "delete", "activity_participation", participationId);
            
            await backendApi.delete(`/activities/participation/${participationId}`);
            
            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "activity.student_unenrolled",
                entityType: "activity_participation",
                entityId: participationId,
                details: { unenrolled: true },
            });
            
            return { participationId };
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['extra-curricular-activities'] });
            queryClient.invalidateQueries({ queryKey: ['activity-participation'] });
            toast.success('Student unenrolled successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to unenroll student: ${error.message}`);
        },
    });
};

// ============================================================================
// SESSION MANAGEMENT
// ============================================================================

export const useActivitySessions = (activityId?: string, upcoming?: boolean) => {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['activity-sessions', activityId, upcoming, profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) return [];
            
            try {
                const params = new URLSearchParams();
                if (activityId) params.append('activityId', activityId);
                if (upcoming) params.append('upcoming', 'true');
                
                const response = await backendApi.get(`/activities/sessions/list?${params.toString()}`);
                return response.data || [];
            } catch (error) {
                prodConsole.error('Failed to fetch activity sessions:', error);
                throw error;
            }
        },
        enabled: !!profile?.tenant_id,
    });
};

export const useCreateSession = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();
    
    return useMutation({
        mutationFn: async ({ 
            activityId, 
            sessionData 
        }: { 
            activityId: string; 
            sessionData: SessionData; 
        }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
            
            await requirePermission(profile.id, "create", "activity_sessions");
            
            const response = await backendApi.post(`/activities/${activityId}/sessions`, sessionData);
            
            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "activity.session_created",
                entityType: "activity_session",
                entityId: response.data?.id,
                details: { activityId, date: sessionData.session_date },
            });
            
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['activity-sessions'] });
            toast.success('Session created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create session: ${error.message}`);
        },
    });
};

// ============================================================================
// HOUSE SYSTEM
// ============================================================================

export const useHouses = () => {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['houses', profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) return [];
            
            try {
                const response = await backendApi.get('/activities/houses/list');
                return response.data || [];
            } catch (error) {
                prodConsole.error('Failed to fetch houses:', error);
                throw error;
            }
        },
        enabled: !!profile?.tenant_id,
    });
};

export const useHousePointsLeaderboard = (academicYearId?: string) => {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['house-leaderboard', academicYearId, profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) return [];
            
            try {
                const params = new URLSearchParams();
                if (academicYearId) params.append('academicYearId', academicYearId);
                
                const response = await backendApi.get(`/activities/houses/leaderboard?${params.toString()}`);
                return response.data || [];
            } catch (error) {
                prodConsole.error('Failed to fetch house leaderboard:', error);
                throw error;
            }
        },
        enabled: !!profile?.tenant_id,
    });
};

export const useAwardHousePoints = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();
    
    return useMutation({
        mutationFn: async ({ 
            houseId, 
            data 
        }: { 
            houseId: string; 
            data: { 
                studentId?: string; 
                points: number; 
                reason: string; 
                category?: string; 
            }; 
        }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
            
            await requirePermission(profile.id, "create", "house_points");
            
            const response = await backendApi.post(`/activities/houses/${houseId}/points`, data);
            
            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "house.points_awarded",
                entityType: "house_points",
                entityId: response.data?.id,
                details: { houseId, points: data.points, reason: data.reason },
            });
            
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['house-leaderboard'] });
            toast.success('House points awarded successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to award points: ${error.message}`);
        },
    });
};

// ============================================================================
// STATISTICS
// ============================================================================

export const useActivitiesStats = () => {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['activities-stats', profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) return null;
            
            try {
                const response = await backendApi.get('/activities/stats/overview');
                return response.data;
            } catch (error) {
                prodConsole.error('Failed to fetch activities stats:', error);
                throw error;
            }
        },
        enabled: !!profile?.tenant_id,
    });
};

// Re-export types for backward compatibility
export type { Activity, Participant };

// Alias exports for backward compatibility
export const useEnrollInActivity = useEnrollStudent;
export const useUnenrollFromActivity = useUnenrollStudent;

// Hook for activity participation
export const useActivityParticipation = (activityId?: string) => {
    const { profile } = useAuth();
    
    return useQuery<Participant[]>({
        queryKey: ['activity-participation', activityId, profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id || !activityId) return [];
            
            try {
                const response = await backendApi.get<Participant[]>(`/activities/${activityId}/participants`);
                return response.data || [];
            } catch (error) {
                prodConsole.error('Failed to fetch activity participation:', error);
                throw error;
            }
        },
        enabled: !!activityId && !!profile?.tenant_id,
    });
};
