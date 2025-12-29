/**
 * Staff Management API Service
 * 
 * Handles staff CRUD operations, leave management, and department assignments
 */

import { supabase } from '@/integrations/supabase/client';

export interface Staff {
    id: string;
    tenant_id: string;
    organization_id: string;
    user_id: string;
    staff_number: string;
    employment_type: 'full_time' | 'part_time' | 'contract' | 'intern' | 'volunteer';
    employment_status: 'active' | 'on_leave' | 'suspended' | 'terminated' | 'retired';
    department?: string | null;
    designation?: string | null;
    date_of_joining: string;
    contract_end_date?: string | null;
    is_teaching_staff: boolean;
    salary?: number | null;
    bank_account_number?: string | null;
    bank_name?: string | null;
    emergency_contact_name?: string | null;
    emergency_contact_phone?: string | null;
    created_at: string;
    updated_at: string;
}

export interface LeaveRequest {
    id: string;
    tenant_id: string;
    staff_id: string;
    leave_type: 'annual' | 'sick' | 'maternity' | 'paternity' | 'unpaid' | 'compassionate' | 'study';
    start_date: string;
    end_date: string;
    days_count: number;
    reason: string;
    status: 'pending' | 'approved' | 'rejected' | 'canceled';
    approved_by?: string | null;
    approved_at?: string | null;
    rejection_reason?: string | null;
    created_at: string;
    updated_at: string;
}

export interface StaffSubjectAssignment {
    id: string;
    tenant_id: string;
    staff_id: string;
    subject_id: string;
    class_id: string;
    academic_year_id: string;
    is_class_teacher: boolean;
    created_at: string;
}

export interface CreateStaffInput {
    organization_id: string;
    user_id: string;
    staff_number: string;
    employment_type: Staff['employment_type'];
    employment_status?: Staff['employment_status'];
    department?: string;
    designation?: string;
    date_of_joining: string;
    contract_end_date?: string;
    is_teaching_staff?: boolean;
    salary?: number;
    bank_account_number?: string;
    bank_name?: string;
    emergency_contact_name?: string;
    emergency_contact_phone?: string;
}

export type UpdateStaffInput = Partial<CreateStaffInput>;

export interface StaffListParams {
    organizationId?: string;
    employmentType?: Staff['employment_type'];
    employmentStatus?: Staff['employment_status'];
    department?: string;
    isTeachingStaff?: boolean;
    search?: string;
    limit?: number;
    offset?: number;
}

/**
 * Fetch staff members with filters
 */
export async function fetchStaff(params: StaffListParams = {}) {
    let query = supabase
        .from('staff')
        .select(`
      *,
      users (
        id,
        email,
        profiles (
          full_name,
          phone,
          avatar_url
        )
      )
    `)
        .order('created_at', { ascending: false });

    if (params.organizationId) {
        query = query.eq('organization_id', params.organizationId);
    }

    if (params.employmentType) {
        query = query.eq('employment_type', params.employmentType);
    }

    if (params.employmentStatus) {
        query = query.eq('employment_status', params.employmentStatus);
    }

    if (params.department) {
        query = query.eq('department', params.department);
    }

    if (params.isTeachingStaff !== undefined) {
        query = query.eq('is_teaching_staff', params.isTeachingStaff);
    }

    if (params.search) {
        query = query.or(`staff_number.ilike.%${params.search}%,designation.ilike.%${params.search}%`);
    }

    if (params.limit) {
        query = query.limit(params.limit);
    }

    if (params.offset) {
        query = query.range(params.offset, params.offset + (params.limit || 50) - 1);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data as Staff[];
}

/**
 * Fetch staff member by ID
 */
export async function fetchStaffById(id: string) {
    const { data, error } = await supabase
        .from('staff')
        .select(`
      *,
      users (
        id,
        email,
        profiles (
          full_name,
          phone,
          avatar_url,
          date_of_birth,
          gender,
          address
        )
      ),
      staff_subject_assignments (
        *,
        subjects (*),
        classes (*)
      )
    `)
        .eq('id', id)
        .single();

    if (error) throw error;
    return data;
}

/**
 * Create staff member
 */
export async function createStaff(input: CreateStaffInput) {
    const { data, error } = await supabase
        .from('staff')
        .insert({
            ...input,
            employment_status: input.employment_status || 'active',
            is_teaching_staff: input.is_teaching_staff || false,
        })
        .select()
        .single();

    if (error) throw error;
    return data as Staff;
}

/**
 * Update staff member
 */
export async function updateStaff(id: string, input: UpdateStaffInput) {
    const { data, error } = await supabase
        .from('staff')
        .update(input)
        .eq('id', id)
        .select()
        .single();

    if (error) throw error;
    return data as Staff;
}

/**
 * Delete staff member (soft delete)
 */
export async function deleteStaff(id: string) {
    const { error } = await supabase
        .from('staff')
        .update({ employment_status: 'terminated' })
        .eq('id', id);

    if (error) throw error;
}

/**
 * Assign subject to staff
 */
export async function assignSubjectToStaff(input: {
    staff_id: string;
    subject_id: string;
    class_id: string;
    academic_year_id: string;
    is_class_teacher?: boolean;
}) {
    const { data, error } = await supabase
        .from('staff_subject_assignments')
        .insert({
            ...input,
            is_class_teacher: input.is_class_teacher || false,
        })
        .select()
        .single();

    if (error) throw error;
    return data as StaffSubjectAssignment;
}

/**
 * Remove subject assignment
 */
export async function removeSubjectAssignment(assignmentId: string) {
    const { error } = await supabase
        .from('staff_subject_assignments')
        .delete()
        .eq('id', assignmentId);

    if (error) throw error;
}

/**
 * Fetch staff subject assignments
 */
export async function fetchStaffAssignments(staffId: string, academicYearId?: string) {
    let query = supabase
        .from('staff_subject_assignments')
        .select(`
      *,
      subjects (*),
      classes (*)
    `)
        .eq('staff_id', staffId);

    if (academicYearId) {
        query = query.eq('academic_year_id', academicYearId);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data;
}

/**
 * Create leave request
 */
export async function createLeaveRequest(input: {
    staff_id: string;
    leave_type: LeaveRequest['leave_type'];
    start_date: string;
    end_date: string;
    reason: string;
}) {
    // Calculate days count
    const start = new Date(input.start_date);
    const end = new Date(input.end_date);
    const days_count = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    const { data, error } = await supabase
        .from('staff_leave_requests')
        .insert({
            ...input,
            days_count,
            status: 'pending',
        })
        .select()
        .single();

    if (error) throw error;
    return data as LeaveRequest;
}

/**
 * Approve leave request
 */
export async function approveLeaveRequest(requestId: string, approvedBy: string) {
    const { data, error } = await supabase
        .from('staff_leave_requests')
        .update({
            status: 'approved',
            approved_by: approvedBy,
            approved_at: new Date().toISOString(),
        })
        .eq('id', requestId)
        .select()
        .single();

    if (error) throw error;
    return data as LeaveRequest;
}

/**
 * Reject leave request
 */
export async function rejectLeaveRequest(requestId: string, approvedBy: string, reason: string) {
    const { data, error } = await supabase
        .from('staff_leave_requests')
        .update({
            status: 'rejected',
            approved_by: approvedBy,
            approved_at: new Date().toISOString(),
            rejection_reason: reason,
        })
        .eq('id', requestId)
        .select()
        .single();

    if (error) throw error;
    return data as LeaveRequest;
}

/**
 * Fetch leave requests
 */
export async function fetchLeaveRequests(params: {
    staffId?: string;
    status?: LeaveRequest['status'];
    year?: number;
}) {
    let query = supabase
        .from('staff_leave_requests')
        .select(`
      *,
      staff (
        *,
        users (
          profiles (
            full_name
          )
        )
      )
    `)
        .order('created_at', { ascending: false });

    if (params.staffId) {
        query = query.eq('staff_id', params.staffId);
    }

    if (params.status) {
        query = query.eq('status', params.status);
    }

    if (params.year) {
        const startOfYear = `${params.year}-01-01`;
        const endOfYear = `${params.year}-12-31`;
        query = query.gte('start_date', startOfYear).lte('end_date', endOfYear);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data;
}

/**
 * Get staff leave balance
 */
export async function getStaffLeaveBalance(staffId: string, year: number) {
    // Fetch all approved leave for the year
    const startOfYear = `${year}-01-01`;
    const endOfYear = `${year}-12-31`;

    const { data, error } = await supabase
        .from('staff_leave_requests')
        .select('leave_type, days_count')
        .eq('staff_id', staffId)
        .eq('status', 'approved')
        .gte('start_date', startOfYear)
        .lte('end_date', endOfYear);

    if (error) throw error;

    // Calculate balance by leave type
    const balance: Record<string, { taken: number; remaining: number }> = {
        annual: { taken: 0, remaining: 21 }, // 21 days annual leave (Kenya standard)
        sick: { taken: 0, remaining: 14 },   // 14 days sick leave
        maternity: { taken: 0, remaining: 90 }, // 90 days maternity
        paternity: { taken: 0, remaining: 14 }, // 14 days paternity
    };

    data?.forEach(leave => {
        if (balance[leave.leave_type]) {
            balance[leave.leave_type].taken += leave.days_count;
            balance[leave.leave_type].remaining -= leave.days_count;
        }
    });

    return balance;
}

/**
 * Get staff statistics
 */
export async function getStaffStatistics(organizationId?: string) {
    let query = supabase
        .from('staff')
        .select('employment_status, employment_type, is_teaching_staff');

    if (organizationId) {
        query = query.eq('organization_id', organizationId);
    }

    const { data, error } = await query;

    if (error) throw error;

    const stats = {
        total: data?.length || 0,
        active: data?.filter(s => s.employment_status === 'active').length || 0,
        onLeave: data?.filter(s => s.employment_status === 'on_leave').length || 0,
        teaching: data?.filter(s => s.is_teaching_staff).length || 0,
        nonTeaching: data?.filter(s => !s.is_teaching_staff).length || 0,
        fullTime: data?.filter(s => s.employment_type === 'full_time').length || 0,
        partTime: data?.filter(s => s.employment_type === 'part_time').length || 0,
        contract: data?.filter(s => s.employment_type === 'contract').length || 0,
    };

    return stats;
}
