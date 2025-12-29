/**
 * Health Services / Clinic API
 * 
 * Manage clinic visits, immunizations, and health screening
 */

import { supabase } from '@/integrations/supabase/client';

// ============= INTERFACES =============

export interface ClinicVisit {
    id: string;
    tenant_id: string;
    student_id: string;
    visit_date: string;
    visit_time: string;
    complaint: string;
    diagnosis?: string;
    treatment?: string;
    prescription?: string;
    temperature?: number;
    blood_pressure?: string;
    weight?: number;
    referred_to?: string;
    return_to_class: boolean;
    attended_by?: string;
    notes?: string;
    created_at: string;
    updated_at: string;
}

export interface ImmunizationRecord {
    id: string;
    tenant_id: string;
    student_id: string;
    vaccine_name: string;
    vaccine_code?: string;
    dose_number?: number;
    administration_date: string;
    next_dose_date?: string;
    administered_by?: string;
    clinic_facility?: string;
    batch_number?: string;
    side_effects?: string;
    verified: boolean;
    created_at: string;
    updated_at: string;
}

// ============= CLINIC VISITS =============

export async function recordClinicVisit(input: {
    student_id: string;
    complaint: string;
    diagnosis?: string;
    treatment?: string;
    prescription?: string;
    temperature?: number;
    blood_pressure?: string;
    weight?: number;
    referred_to?: string;
    return_to_class?: boolean;
    attended_by?: string;
    notes?: string;
}) {
    const { data, error } = await supabase
        .from('clinic_visits')
        .insert({
            ...input,
            visit_date: new Date().toISOString().split('T')[0],
            visit_time: new Date().toTimeString().split(' ')[0],
            return_to_class: input.return_to_class !== undefined ? input.return_to_class : true,
        })
        .select()
        .single();

    if (error) throw error;
    return data as ClinicVisit;
}

export async function updateClinicVisit(id: string, input: Partial<ClinicVisit>) {
    const { data, error } = await supabase
        .from('clinic_visits')
        .update(input)
        .eq('id', id)
        .select()
        .single();

    if (error) throw error;
    return data;
}

export async function fetchClinicVisits(params: {
    studentId?: string;
    startDate?: string;
    endDate?: string;
    attendedBy?: string;
}) {
    let query = supabase
        .from('clinic_visits')
        .select(`
      *,
      students (
        id,
        first_name,
        last_name,
        classes (
          name
        )
      ),
      nurse:users!clinic_visits_attended_by_fkey (
        profiles (
          full_name
        )
      )
    `)
        .order('visit_date', { ascending: false })
        .order('visit_time', { ascending: false });

    if (params.studentId) query = query.eq('student_id', params.studentId);
    if (params.startDate) query = query.gte('visit_date', params.startDate);
    if (params.endDate) query = query.lte('visit_date', params.endDate);
    if (params.attendedBy) query = query.eq('attended_by', params.attendedBy);

    const { data, error } = await query;
    if (error) throw error;
    return data;
}

export async function getStudentClinicHistory(studentId: string) {
    const { data, error } = await supabase
        .from('clinic_visits')
        .select('*')
        .eq('student_id', studentId)
        .order('visit_date', { ascending: false })
        .order('visit_time', { ascending: false });

    if (error) throw error;
    return data as ClinicVisit[];
}

export async function getClinicStatistics(startDate?: string, endDate?: string) {
    let query = supabase
        .from('clinic_visits')
        .select('return_to_class, referred_to');

    if (startDate) query = query.gte('visit_date', startDate);
    if (endDate) query = query.lte('visit_date', endDate);

    const { data, error } = await query;
    if (error) throw error;

    const stats = {
        totalVisits: data?.length || 0,
        returnedToClass: data?.filter(v => v.return_to_class).length || 0,
        referrals: data?.filter(v => v.referred_to).length || 0,
    };

    return stats;
}

// ============= IMMUNIZATION RECORDS =============

export async function recordImmunization(input: {
    student_id: string;
    vaccine_name: string;
    vaccine_code?: string;
    dose_number?: number;
    administration_date: string;
    next_dose_date?: string;
    administered_by?: string;
    clinic_facility?: string;
    batch_number?: string;
    side_effects?: string;
}) {
    const { data, error } = await supabase
        .from('immunization_records')
        .insert({ ...input, verified: false })
        .select()
        .single();

    if (error) throw error;
    return data as ImmunizationRecord;
}

export async function verifyImmunization(id: string) {
    const { data, error } = await supabase
        .from('immunization_records')
        .update({ verified: true })
        .eq('id', id)
        .select()
        .single();

    if (error) throw error;
    return data;
}

export async function fetchImmunizationRecords(studentId: string) {
    const { data, error } = await supabase
        .from('immunization_records')
        .select('*')
        .eq('student_id', studentId)
        .order('administration_date', { ascending: false });

    if (error) throw error;
    return data as ImmunizationRecord[];
}

export async function getUpcomingVaccinations(daysAhead = 30) {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + daysAhead);

    const { data, error } = await supabase
        .from('immunization_records')
        .select(`
      *,
      students (
        id,
        first_name,
        last_name
      )
    `)
        .not('next_dose_date', 'is', null)
        .lte('next_dose_date', futureDate.toISOString().split('T')[0])
        .gte('next_dose_date', new Date().toISOString().split('T')[0])
        .order('next_dose_date');

    if (error) throw error;
    return data;
}

export async function getImmunizationCoverage(vaccineNames?: string[]) {
    let query = supabase
        .from('immunization_records')
        .select('vaccine_name, student_id');

    if (vaccineNames && vaccineNames.length > 0) {
        query = query.in('vaccine_name', vaccineNames);
    }

    const { data, error } = await query;
    if (error) throw error;

    // Count unique students per vaccine
    const coverage: Record<string, number> = {};
    data?.forEach(record => {
        if (!coverage[record.vaccine_name]) {
            coverage[record.vaccine_name] = 0;
        }
        coverage[record.vaccine_name]++;
    });

    return coverage;
}

// ============= HEALTH SCREENING =============

export async function getStudentHealthProfile(studentId: string) {
    // Get medical records
    const { data: medical } = await supabase
        .from('student_medical_records')
        .select('*')
        .eq('student_id', studentId)
        .single();

    // Get recent clinic visits
    const { data: recentVisits } = await supabase
        .from('clinic_visits')
        .select('*')
        .eq('student_id', studentId)
        .order('visit_date', { ascending: false })
        .limit(5);

    // Get immunizations
    const { data: immunizations } = await supabase
        .from('immunization_records')
        .select('*')
        .eq('student_id', studentId)
        .order('administration_date', { ascending: false });

    return {
        medicalRecords: medical,
        recentClinicVisits: recentVisits,
        immunizations: immunizations,
    };
}
