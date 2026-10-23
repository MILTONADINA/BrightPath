/**
 * Extra-Curricular Activities - shared types
 */

export interface ApiError {
    response?: { status?: number };
    message?: string;
}

export interface SessionData {
    session_date: string;
    start_time?: string;
    end_time?: string;
    location?: string;
    notes?: string;
}

export interface Activity {
    id: string;
    activity_name: string;
    activity_type: string;
    description?: string;
    coordinator_id?: string;
    max_participants?: number;
    max_members?: number;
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

export interface HouseLeaderboardEntry {
    house: {
        id: string;
        name: string;
        color?: string | null;
        organization_id: string;
    };
    totalPoints: number;
}

export interface ActivitiesStats {
    totalActivities: number;
    activeActivities: number;
    totalParticipation: number;
    totalSessions: number;
    upcomingSessions: number;
    totalHouses: number;
    activitiesByType: Array<{
        activity_type: string;
        _count: number;
    }>;
}

export interface _ActivityInsert {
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

export interface Participant {
    id: string;
    activity_id: string;
    student_id: string;
    role: string;
    status: 'active' | 'inactive';
    joined_date: string;
    left_date?: string | null;
    tenant_id: string;
    academic_year_id?: string;
    students?: {
        id: string;
        first_name?: string;
        last_name?: string;
        admission_number?: string;
        profiles?: { full_name?: string } | null;
    } | null;
}

export interface NumberedPageMeta {
    total: number;
    page: number;
    limit: number;
    hasMore: boolean;
}

export interface ActivityPage {
    data: Activity[];
    meta: NumberedPageMeta;
}

export interface ParticipantPage {
    data: Participant[];
    meta: NumberedPageMeta;
}

export interface ActivityListFilters {
    category?: string;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
}

export interface ParticipationListFilters {
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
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

// The PATCH endpoint maps to UpdateActivityDto, which whitelists `max_members`
// (the real extra_curricular_activities column) rather than the create-side
// `max_participants` alias. Everything else mirrors the create input.
export type UpdateActivityInput = Partial<
    Omit<CreateActivityInput, 'max_participants'>
> & {
    max_members?: number;
};
