/**
 * TVET (Technical & Vocational Education) API Service
 * 
 * Handles competency assessments and industry attachments
 */

import { supabase } from '@/integrations/supabase/client';

export interface CompetencyUnit {
    id: string;
    tenant_id: string;
    program_id: string;
    unit_code: string;
    unit_title: string;
    description?: string | null;
    theory_hours: number;
    practical_hours: number;
    total_hours: number;
    level: number; // TVET level 1-7
    is_core: boolean;
    learning_outcomes?: string | null;
    assessment_criteria?: string | null;
    created_at: string;
    updated_at: string;
}

export interface CompetencyAssessment {
    id: string;
    tenant_id: string;
    student_id: string;
    unit_id: string;
    enrollment_id: string;
    theory_result?: 'competent' | 'not_yet_competent' | null;
    practical_result?: 'competent' | 'not_yet_competent' | null;
    overall_result: 'competent' | 'not_yet_competent';
    assessment_date?: string | null;
    assessor_id: string;
    attempt_number: number;
    feedback?: string | null;
    created_at: string;
    updated_at: string;
}

export interface IndustryAttachment {
    id: string;
    tenant_id: string;
    student_id: string;
    enrollment_id: string;
    company_name: string;
    company_address?: string | null;
    company_contact_person?: string | null;
    company_contact_phone?: string | null;
    company_contact_email?: string | null;
    supervisor_name?: string | null;
    start_date: string;
    end_date: string;
    status: 'pending' | 'approved' | 'ongoing' | 'completed' | 'terminated';
    industry_supervisor_score?: number | null;
    institution_assessor_score?: number | null;
    final_score?: number | null;
    approved_by?: string | null;
    approval_date?: string | null;
    completion_report?: string | null;
    created_at: string;
    updated_at: string;
}

export interface AttachmentLogbook {
    id: string;
    tenant_id: string;
    attachment_id: string;
    entry_date: string;
    week_number?: number | null;
    activities_description: string;
    skills_learned?: string | null;
    supervisor_signature_url?: string | null;
    supervisor_comments?: string | null;
    uploaded_at?: string | null;
    created_at: string;
    updated_at: string;
}

/**
 * Create competency unit
 */
export async function createCompetencyUnit(
    input: Omit<CompetencyUnit, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
) {
    const { data, error } = await supabase
        .from('competency_units')
        .insert(input)
        .select()
        .single();

    if (error) throw error;
    return data as CompetencyUnit;
}

/**
 * Fetch competency units for a program
 */
export async function fetchCompetencyUnits(programId: string) {
    const { data, error } = await supabase
        .from('competency_units')
        .select('*')
        .eq('program_id', programId)
        .order('level')
        .order('unit_code');

    if (error) throw error;
    return data as CompetencyUnit[];
}

/**
 * Assess student competency
 */
export async function assessCompetency(
    input: Omit<CompetencyAssessment, 'id' | 'tenant_id' | 'overall_result' | 'created_at' | 'updated_at'>,
    assessorId: string
) {
    // Determine overall result
    const overall_result =
        input.theory_result === 'competent' && input.practical_result === 'competent'
            ? 'competent'
            : 'not_yet_competent';

    const { data, error } = await supabase
        .from('competency_assessments')
        .insert({
            ...input,
            assessor_id: assessorId,
            overall_result,
        })
        .select()
        .single();

    if (error) throw error;
    return data as CompetencyAssessment;
}

/**
 * Fetch student competency assessments
 */
export async function fetchStudentCompetencies(studentId: string, enrollmentId?: string) {
    let query = supabase
        .from('competency_assessments')
        .select(`
      *,
      competency_units (*),
      assessor:staff!competency_assessments_assessor_id_fkey (
        id,
        users (
          profiles (
            full_name
          )
        )
      )
    `)
        .eq('student_id', studentId)
        .order('assessment_date', { ascending: false });

    if (enrollmentId) {
        query = query.eq('enrollment_id', enrollmentId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
}

/**
 * Create industry attachment
 */
export async function createIndustryAttachment(
    input: Omit<IndustryAttachment, 'id' | 'tenant_id' | 'status' | 'created_at' | 'updated_at'>
) {
    const { data, error } = await supabase
        .from('industry_attachments')
        .insert({
            ...input,
            status: 'pending',
        })
        .select()
        .single();

    if (error) throw error;
    return data as IndustryAttachment;
}

/**
 * Approve industry attachment
 */
export async function approveIndustryAttachment(attachmentId: string, approvedBy: string) {
    const { data, error } = await supabase
        .from('industry_attachments')
        .update({
            status: 'approved',
            approved_by: approvedBy,
            approval_date: new Date().toISOString().split('T')[0],
        })
        .eq('id', attachmentId)
        .select()
        .single();

    if (error) throw error;
    return data as IndustryAttachment;
}

/**
 * Update attachment status
 */
export async function updateAttachmentStatus(
    attachmentId: string,
    status: IndustryAttachment['status']
) {
    const { data, error } = await supabase
        .from('industry_attachments')
        .update({ status })
        .eq('id', attachmentId)
        .select()
        .single();

    if (error) throw error;
    return data as IndustryAttachment;
}

/**
 * Grade industry attachment
 */
export async function gradeIndustryAttachment(
    attachmentId: string,
    scores: {
        industry_supervisor_score: number;
        institution_assessor_score: number;
    }
) {
    const final_score = (scores.industry_supervisor_score + scores.institution_assessor_score) / 2;

    const { data, error } = await supabase
        .from('industry_attachments')
        .update({
            ...scores,
            final_score,
            status: 'completed',
        })
        .eq('id', attachmentId)
        .select()
        .single();

    if (error) throw error;
    return data as IndustryAttachment;
}

/**
 * Fetch student attachments
 */
export async function fetchStudentAttachments(studentId: string) {
    const { data, error } = await supabase
        .from('industry_attachments')
        .select('*')
        .eq('student_id', studentId)
        .order('start_date', { ascending: false });

    if (error) throw error;
    return data as IndustryAttachment[];
}

/**
 * Create logbook entry
 */
export async function createLogbookEntry(
    input: Omit<AttachmentLogbook, 'id' | 'tenant_id' | 'uploaded_at' | 'created_at' | 'updated_at'>
) {
    const { data, error } = await supabase
        .from('attachment_logbooks')
        .insert({
            ...input,
            uploaded_at: new Date().toISOString(),
        })
        .select()
        .single();

    if (error) throw error;
    return data as AttachmentLogbook;
}

/**
 * Fetch attachment logbook entries
 */
export async function fetchAttachmentLogbook(attachmentId: string) {
    const { data, error } = await supabase
        .from('attachment_logbooks')
        .select('*')
        .eq('attachment_id', attachmentId)
        .order('entry_date', { ascending: true });

    if (error) throw error;
    return data as AttachmentLogbook[];
}

/**
 * Get competency completion summary
 */
export async function getCompetencyCompletionSummary(studentId: string, programId: string) {
    // Get all units for program
    const { data: allUnits } = await supabase
        .from('competency_units')
        .select('id')
        .eq('program_id', programId);

    // Get completed units for student
    const { data: completedUnits } = await supabase
        .from('competency_assessments')
        .select('unit_id')
        .eq('student_id', studentId)
        .eq('overall_result', 'competent');

    const totalUnits = allUnits?.length || 0;
    const completedCount = completedUnits?.length || 0;

    return {
        totalUnits,
        completedUnits: completedCount,
        percentageComplete: totalUnits > 0 ? (completedCount / totalUnits) * 100 : 0,
    };
}
