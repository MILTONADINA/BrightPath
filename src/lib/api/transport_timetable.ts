/**
 * Transport & Timetable API Service
 * 
 * Handles transport routes and timetabling
 */

import { supabase } from '@/integrations/supabase/client';

export interface TransportRoute {
    id: string;
    tenant_id: string;
    organization_id: string;
    route_name: string;
    route_code?: string | null;
    description?: string | null;
    vehicle_registration?: string | null;
    driver_name?: string | null;
    driver_phone?: string | null;
    capacity?: number | null;
    monthly_fee?: number | null;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface RouteStop {
    id: string;
    route_id: string;
    stop_name: string;
    stop_order: number;
    pickup_time?: string | null;
    dropoff_time?: string | null;
    location_description?: string | null;
    created_at: string;
}

export interface TransportAssignment {
    id: string;
    tenant_id: string;
    student_id: string;
    route_id: string;
    stop_id?: string | null;
    academic_year_id: string;
    start_date: string;
    end_date?: string | null;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface Timetable {
    id: string;
    tenant_id: string;
    organization_id: string;
    academic_year_id: string;
    term_id?: string | null;
    name: string;
    type: 'weekly' | 'daily' | 'exam';
    effective_from: string;
    effective_to?: string | null;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface TimetableEntry {
    id: string;
    tenant_id: string;
    timetable_id: string;
    class_id: string;
    subject_id: string;
    teacher_id?: string | null;
    day_of_week: 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';
    period_number: number;
    start_time: string;
    end_time: string;
    room?: string | null;
    notes?: string | null;
    created_at: string;
    updated_at: string;
}

/**
 * Create transport route
 */
export async function createTransportRoute(
    input: Omit<TransportRoute, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
) {
    const { data, error } = await supabase
        .from('transport_routes')
        .insert(input)
        .select()
        .single();

    if (error) throw error;
    return data as TransportRoute;
}

/**
 * Fetch transport routes
 */
export async function fetchTransportRoutes(organizationId?: string) {
    let query = supabase
        .from('transport_routes')
        .select('*')
        .eq('is_active', true)
        .order('route_name');

    if (organizationId) {
        query = query.eq('organization_id', organizationId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data as TransportRoute[];
}

/**
 * Add route stops
 */
export async function addRouteStops(routeId: string, stops: Omit<RouteStop, 'id' | 'route_id' | 'created_at'>[]) {
    const { data, error } = await supabase
        .from('route_stops')
        .insert(stops.map(stop => ({ ...stop, route_id: routeId })))
        .select();

    if (error) throw error;
    return data as RouteStop[];
}

/**
 * Assign student to route
 */
export async function assignStudentToRoute(
    input: Omit<TransportAssignment, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
) {
    const { data, error } = await supabase
        .from('transport_assignments')
        .insert(input)
        .select()
        .single();

    if (error) throw error;
    return data as TransportAssignment;
}

/**
 * Fetch route assignments
 */
export async function fetchRouteAssignments(routeId: string) {
    const { data, error } = await supabase
        .from('transport_assignments')
        .select(`
      *,
      students (
        id,
        first_name,
        last_name,
        admission_number
      ),
      route_stops (
        stop_name,
        pickup_time
      )
    `)
        .eq('route_id', routeId)
        .eq('is_active', true);

    if (error) throw error;
    return data;
}

/**
 * Create timetable
 */
export async function createTimetable(
    input: Omit<Timetable, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
) {
    const { data, error } = await supabase
        .from('timetables')
        .insert(input)
        .select()
        .single();

    if (error) throw error;
    return data as Timetable;
}

/**
 * Add timetable entries
 */
export async function addTimetableEntries(
    timetableId: string,
    entries: Omit<TimetableEntry, 'id' | 'tenant_id' | 'timetable_id' | 'created_at' | 'updated_at'>[]
) {
    const { data, error } = await supabase
        .from('timetable_entries')
        .insert(entries.map(entry => ({ ...entry, timetable_id: timetableId })))
        .select();

    if (error) throw error;
    return data as TimetableEntry[];
}

/**
 * Fetch timetable for a class
 */
export async function fetchClassTimetable(classId: string) {
    const { data, error } = await supabase
        .from('timetable_entries')
        .select(`
      *,
      subjects (*),
      teacher:staff!timetable_entries_teacher_id_fkey (
        id,
        users (
          profiles (
            full_name
          )
        )
      )
    `)
        .eq('class_id', classId)
        .order('day_of_week')
        .order('period_number');

    if (error) throw error;
    return data;
}
