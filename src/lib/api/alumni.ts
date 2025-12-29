/**
 * Alumni Management API Service
 * 
 * Handles alumni tracking, events, employment, and donations
 */

import { supabase } from '@/integrations/supabase/client';

export interface Alumni {
    id: string;
    tenant_id: string;
    student_id: string;
    graduation_year: number;
    graduation_class?: string | null;
    degree_earned?: string | null;
    achievements?: string | null;
    current_occupation?: string | null;
    current_company?: string | null;
    current_location?: string | null;
    linkedin_url?: string | null;
    is_willing_to_mentor: boolean;
    is_public_profile: boolean;
    bio?: string | null;
    created_at: string;
    updated_at: string;
}

export interface AlumniEmployment {
    id: string;
    alumni_id: string;
    company_name: string;
    job_title: string;
    industry?: string | null;
    start_date: string;
    end_date?: string | null;
    is_current: boolean;
    description?: string | null;
    created_at: string;
}

export interface AlumniDonation {
    id: string;
    tenant_id: string;
    alumni_id: string;
    amount: number;
    currency: string;
    donation_type: 'monetary' | 'in_kind' | 'scholarship' | 'infrastructure';
    purpose?: string | null;
    payment_method?: string | null;
    payment_reference?: string | null;
    donation_date: string;
    is_anonymous: boolean;
    receipt_number?: string | null;
    thank_you_sent: boolean;
    created_at: string;
}

export interface AlumniEvent {
    id: string;
    tenant_id: string;
    title: string;
    description?: string | null;
    event_date: string;
    location?: string | null;
    event_type: 'reunion' | 'networking' | 'fundraising' | 'mentorship' | 'social' | 'other';
    is_published: boolean;
    created_by: string;
    created_at: string;
    updated_at: string;
}

export interface CreateAlumniInput {
    student_id: string;
    graduation_year: number;
    graduation_class?: string;
    degree_earned?: string;
    achievements?: string;
    current_occupation?: string;
    current_company?: string;
    current_location?: string;
    linkedin_url?: string;
    is_willing_to_mentor?: boolean;
    is_public_profile?: boolean;
    bio?: string;
}

export type UpdateAlumniInput = Partial<CreateAlumniInput>;

/**
 * Create alumni record
 */
export async function createAlumni(input: CreateAlumniInput) {
    const { data, error } = await supabase
        .from('alumni')
        .insert({
            ...input,
            is_willing_to_mentor: input.is_willing_to_mentor || false,
            is_public_profile: input.is_public_profile !== undefined ? input.is_public_profile : true,
        })
        .select()
        .single();

    if (error) throw error;
    return data as Alumni;
}

/**
 * Update alumni record
 */
export async function updateAlumni(id: string, input: UpdateAlumniInput) {
    const { data, error } = await supabase
        .from('alumni')
        .update(input)
        .eq('id', id)
        .select()
        .single();

    if (error) throw error;
    return data as Alumni;
}

/**
 * Fetch alumni with filters
 */
export async function fetchAlumni(params: {
    graduationYear?: number;
    isPublicProfile?: boolean;
    isWillingToMentor?: boolean;
    search?: string;
    limit?: number;
    offset?: number;
} = {}) {
    let query = supabase
        .from('alumni')
        .select(`
      *,
      students (
        id,
        first_name,
        last_name,
        users (
          profiles (
            full_name,
            avatar_url
          )
        )
      )
    `)
        .order('graduation_year', { ascending: false });

    if (params.graduationYear) {
        query = query.eq('graduation_year', params.graduationYear);
    }

    if (params.isPublicProfile !== undefined) {
        query = query.eq('is_public_profile', params.isPublicProfile);
    }

    if (params.isWillingToMentor !== undefined) {
        query = query.eq('is_willing_to_mentor', params.isWillingToMentor);
    }

    if (params.search) {
        query = query.or(`current_company.ilike.%${params.search}%,current_occupation.ilike.%${params.search}%`);
    }

    if (params.limit) {
        query = query.limit(params.limit);
    }

    if (params.offset) {
        query = query.range(params.offset, params.offset + (params.limit || 50) - 1);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data;
}

/**
 * Fetch alumni by ID
 */
export async function fetchAlumniById(id: string) {
    const { data, error } = await supabase
        .from('alumni')
        .select(`
      *,
      students (
        id,
        first_name,
        last_name,
        date_of_birth,
        users (
          email,
          profiles (
            full_name,
            avatar_url,
            phone
          )
        )
      ),
      alumni_employment (*),
      alumni_donations (*)
    `)
        .eq('id', id)
        .single();

    if (error) throw error;
    return data;
}

/**
 * Add employment record
 */
export async function addAlumniEmployment(input: Omit<AlumniEmployment, 'id' | 'created_at'>) {
    const { data, error } = await supabase
        .from('alumni_employment')
        .insert(input)
        .select()
        .single();

    if (error) throw error;
    return data as AlumniEmployment;
}

/**
 * Update employment record
 */
export async function updateAlumniEmployment(id: string, input: Partial<Omit<AlumniEmployment, 'id' | 'created_at'>>) {
    const { data, error } = await supabase
        .from('alumni_employment')
        .update(input)
        .eq('id', id)
        .select()
        .single();

    if (error) throw error;
    return data as AlumniEmployment;
}

/**
 * Record donation
 */
export async function recordAlumniDonation(input: Omit<AlumniDonation, 'id' | 'created_at' | 'thank_you_sent'>) {
    const { data, error } = await supabase
        .from('alumni_donations')
        .insert({
            ...input,
            thank_you_sent: false,
        })
        .select()
        .single();

    if (error) throw error;
    return data as AlumniDonation;
}

/**
 * Mark thank you sent for donation
 */
export async function markThankYouSent(donationId: string) {
    const { error } = await supabase
        .from('alumni_donations')
        .update({ thank_you_sent: true })
        .eq('id', donationId);

    if (error) throw error;
}

/**
 * Fetch alumni donations
 */
export async function fetchAlumniDonations(params: {
    alumniId?: string;
    year?: number;
    isAnonymous?: boolean;
} = {}) {
    let query = supabase
        .from('alumni_donations')
        .select(`
      *,
      alumni (
        *,
        students (
          first_name,
          last_name
        )
      )
    `)
        .order('donation_date', { ascending: false });

    if (params.alumniId) {
        query = query.eq('alumni_id', params.alumniId);
    }

    if (params.year) {
        const startOfYear = `${params.year}-01-01`;
        const endOfYear = `${params.year}-12-31`;
        query = query.gte('donation_date', startOfYear).lte('donation_date', endOfYear);
    }

    if (params.isAnonymous !== undefined) {
        query = query.eq('is_anonymous', params.isAnonymous);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data;
}

/**
 * Get donation statistics
 */
export async function getAlumniDonationStats(year?: number) {
    let query = supabase
        .from('alumni_donations')
        .select('amount, currency, donation_type');

    if (year) {
        const startOfYear = `${year}-01-01`;
        const endOfYear = `${year}-12-31`;
        query = query.gte('donation_date', startOfYear).lte('donation_date', endOfYear);
    }

    const { data, error } = await query;

    if (error) throw error;

    const stats = {
        totalDonations: data?.length || 0,
        totalAmount: data?.reduce((sum, d) => sum + d.amount, 0) || 0,
        byType: {
            monetary: data?.filter(d => d.donation_type === 'monetary').length || 0,
            inKind: data?.filter(d => d.donation_type === 'in_kind').length || 0,
            scholarship: data?.filter(d => d.donation_type === 'scholarship').length || 0,
            infrastructure: data?.filter(d => d.donation_type === 'infrastructure').length || 0,
        },
    };

    return stats;
}

/**
 * Create alumni event
 */
export async function createAlumniEvent(input: Omit<AlumniEvent, 'id' | 'created_at' | 'updated_at'>, createdBy: string) {
    const { data, error } = await supabase
        .from('alumni_events')
        .insert({
            ...input,
            created_by: createdBy,
            is_published: input.is_published !== undefined ? input.is_published : true,
        })
        .select()
        .single();

    if (error) throw error;
    return data as AlumniEvent;
}

/**
 * Fetch alumni events
 */
export async function fetchAlumniEvents(params: {
    isPublished?: boolean;
    fromDate?: string;
    limit?: number;
} = {}) {
    let query = supabase
        .from('alumni_events')
        .select('*')
        .order('event_date', { ascending: true });

    if (params.isPublished !== undefined) {
        query = query.eq('is_published', params.isPublished);
    }

    if (params.fromDate) {
        query = query.gte('event_date', params.fromDate);
    }

    if (params.limit) {
        query = query.limit(params.limit);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data as AlumniEvent[];
}

/**
 * Get alumni statistics
 */
export async function getAlumniStatistics() {
    const { data, error } = await supabase
        .from('alumni')
        .select('graduation_year, is_willing_to_mentor, is_public_profile');

    if (error) throw error;

    const currentYear = new Date().getFullYear();
    const stats = {
        total: data?.length || 0,
        recentGraduates: data?.filter(a => a.graduation_year >= currentYear - 5).length || 0,
        mentors: data?.filter(a => a.is_willing_to_mentor).length || 0,
        publicProfiles: data?.filter(a => a.is_public_profile).length || 0,
        byDecade: {} as Record<string, number>,
    };

    // Group by decade
    data?.forEach(alumni => {
        const decade = `${Math.floor(alumni.graduation_year / 10) * 10}s`;
        stats.byDecade[decade] = (stats.byDecade[decade] || 0) + 1;
    });

    return stats;
}
