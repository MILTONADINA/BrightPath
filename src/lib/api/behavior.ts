/**
 * Behavior & Discipline Management API
 * 
 * Track student behavior incidents and disciplinary actions
 */

import { supabase } from '@/integrations/supabase/client';

// ============= INTERFACES =============

export interface House {
    id: string;
    tenant_id: string;
    organization_id: string;
    name: string;
    color?: string;
    motto?: string;
    house_master_id?: string;
    points_total: number;
    created_at: string;
    updated_at: string;
}

export interface HousePoint {
    id: string;
    tenant_id: string;
    house_id: string;
    student_id?: string;
    points: number;
    reason: string;
    category: 'academic' | 'sports' | 'conduct' | 'service' | 'arts' | 'other';
    awarded_by: string;
    awarded_date: string;
    created_at: string;
}

export interface BehaviorIncident {
    id: string;
    tenant_id: string;
    student_id: string;
    incident_type: 'misconduct' | 'fighting' | 'bullying' | 'disrespect' | 'truancy' |
    'academic_dishonesty' | 'substance_abuse' | 'vandalism' | 'theft' | 'other';
    severity: 'minor' | 'moderate' | 'major' | 'severe';
    incident_date: string;
    location?: string;
    description: string;
    witnesses?: string;
    reported_by: string;
    status: 'reported' | 'investigating' | 'resolved' | 'escalated';
    created_at: string;
    updated_at: string;
}

export interface DisciplineAction {
    id: string;
    tenant_id: string;
    incident_id: string;
    action_type: 'warning' | 'detention' | 'suspension' | 'expulsion' | 'community_service' |
    'parent_conference' | 'counseling' | 'loss_of_privileges' | 'other';
    action_date: string;
    duration_days?: number;
    description?: string;
    assigned_by: string;
    completed: boolean;
    completion_date?: string;
    notes?: string;
    created_at: string;
    updated_at: string;
}

// ============= HOUSE SYSTEM =============

export async function createHouse(input: {
    organization_id: string;
    name: string;
    color?: string;
    motto?: string;
    house_master_id?: string;
}) {
    const { data, error } = await supabase
        .from('houses')
        .insert({ ...input, points_total: 0 })
        .select()
        .single();

    if (error) throw error;
    return data as House;
}

export async function fetchHouses(organizationId?: string) {
    let query = supabase
        .from('houses')
        .select(`
      *,
      house_master:staff!houses_house_master_id_fkey (
        id,
        users (
          profiles (
            full_name
          )
        )
      )
    `)
        .order('points_total', { ascending: false });

    if (organizationId) {
        query = query.eq('organization_id', organizationId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
}

export async function awardHousePoints(input: {
    house_id: string;
    student_id?: string;
    points: number;
    reason: string;
    category: HousePoint['category'];
    awarded_by: string;
}) {
    // Award points
    const { data, error } = await supabase
        .from('house_points')
        .insert(input)
        .select()
        .single();

    if (error) throw error;

    // Update house total
    const { error: updateError } = await supabase.rpc('increment_house_points', {
        house_id: input.house_id,
        points: input.points,
    });

    if (updateError) throw updateError;

    return data as HousePoint;
}

export async function getHousePointsLeaderboard(academicYearId?: string) {
    const query = supabase
        .from('house_points')
        .select('house_id, points')
        .order('awarded_date', { ascending: false });

    if (academicYearId) {
        // Filter by academic year dates
    }

    const { data, error } = await query;
    if (error) throw error;

    // Group by house
    const leaderboard: Record<string, number> = {};
    data?.forEach(point => {
        leaderboard[point.house_id] = (leaderboard[point.house_id] || 0) + point.points;
    });

    return leaderboard;
}

// ============= BEHAVIOR INCIDENTS =============

export async function createBehaviorIncident(input: {
    student_id: string;
    incident_type: BehaviorIncident['incident_type'];
    severity: BehaviorIncident['severity'];
    incident_date: string;
    location?: string;
    description: string;
    witnesses?: string;
    reported_by: string;
}) {
    const { data, error } = await supabase
        .from('behavior_incidents')
        .insert({ ...input, status: 'reported' })
        .select()
        .single();

    if (error) throw error;
    return data as BehaviorIncident;
}

export async function updateIncidentStatus(id: string, status: BehaviorIncident['status']) {
    const { data, error } = await supabase
        .from('behavior_incidents')
        .update({ status })
        .eq('id', id)
        .select()
        .single();

    if (error) throw error;
    return data;
}

export async function fetchBehaviorIncidents(params: {
    studentId?: string;
    status?: BehaviorIncident['status'];
    severity?: BehaviorIncident['severity'];
    startDate?: string;
    endDate?: string;
}) {
    let query = supabase
        .from('behavior_incidents')
        .select(`
      *,
      students (
        id,
        first_name,
        last_name
      ),
      reporter:users!behavior_incidents_reported_by_fkey (
        profiles (
          full_name
        )
      ),
      discipline_actions (*)
    `)
        .order('incident_date', { ascending: false });

    if (params.studentId) query = query.eq('student_id', params.studentId);
    if (params.status) query = query.eq('status', params.status);
    if (params.severity) query = query.eq('severity', params.severity);
    if (params.startDate) query = query.gte('incident_date', params.startDate);
    if (params.endDate) query = query.lte('incident_date', params.endDate);

    const { data, error } = await query;
    if (error) throw error;
    return data;
}

// ============= DISCIPLINE ACTIONS =============

export async function createDisciplineAction(input: {
    incident_id: string;
    action_type: DisciplineAction['action_type'];
    action_date: string;
    duration_days?: number;
    description?: string;
    assigned_by: string;
}) {
    const { data, error } = await supabase
        .from('discipline_actions')
        .insert({ ...input, completed: false })
        .select()
        .single();

    if (error) throw error;
    return data as DisciplineAction;
}

export async function completeDisciplineAction(id: string, notes?: string) {
    const { data, error } = await supabase
        .from('discipline_actions')
        .update({
            completed: true,
            completion_date: new Date().toISOString().split('T')[0],
            notes,
        })
        .eq('id', id)
        .select()
        .single();

    if (error) throw error;
    return data;
}

export async function getStudentBehaviorSummary(studentId: string) {
    const { data: incidents, error } = await supabase
        .from('behavior_incidents')
        .select('severity, status')
        .eq('student_id', studentId);

    if (error) throw error;

    const summary = {
        total: incidents?.length || 0,
        minor: incidents?.filter(i => i.severity === 'minor').length || 0,
        moderate: incidents?.filter(i => i.severity === 'moderate').length || 0,
        major: incidents?.filter(i => i.severity === 'major').length || 0,
        severe: incidents?.filter(i => i.severity === 'severe').length || 0,
        resolved: incidents?.filter(i => i.status === 'resolved').length || 0,
        pending: incidents?.filter(i => i.status !== 'resolved').length || 0,
    };

    return summary;
}
