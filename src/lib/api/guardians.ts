/**
 * Guardians API Service
 * 
 * Handles all guardian-related database operations via NestJS backend
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface Guardian {
    id: string;
    tenant_id: string;
    organization_id?: string;
    user_id?: string;
    title?: 'Mr' | 'Mrs' | 'Ms' | 'Dr' | 'Prof' | 'Rev';
    first_name: string;
    last_name: string;
    phone_primary: string;
    phone_secondary?: string;
    email?: string;
    address?: string;
    city?: string;
    postal_code?: string;
    occupation?: string;
    employer?: string;
    work_phone?: string;
    national_id?: string;
    photo_url?: string;
    preferred_language: string;
    preferred_contact_method: 'sms' | 'email' | 'phone_call' | 'whatsapp' | 'in_app';
    sms_opt_in: boolean;
    email_opt_in: boolean;
    created_at: string;
    updated_at: string;
}

export interface StudentGuardian {
    id: string;
    tenant_id: string;
    student_id: string;
    guardian_id: string;
    relationship: 'mother' | 'father' | 'guardian' | 'grandmother' | 'grandfather' | 'aunt' | 'uncle' | 'sibling' | 'other';
    is_primary_contact: boolean;
    is_emergency_contact: boolean;
    can_pickup: boolean;
    custody_rights?: 'full' | 'partial' | 'none';
    notes?: string;
    created_at: string;
    updated_at: string;
    guardian?: Guardian;
}

export interface CreateGuardianInput {
    title?: Guardian['title'];
    first_name: string;
    last_name: string;
    phone_primary: string;
    phone_secondary?: string;
    email?: string;
    address?: string;
    city?: string;
    postal_code?: string;
    occupation?: string;
    employer?: string;
    work_phone?: string;
    national_id?: string;
    preferred_language?: string;
    preferred_contact_method?: Guardian['preferred_contact_method'];
    sms_opt_in?: boolean;
    email_opt_in?: boolean;
}

export interface LinkGuardianInput {
    student_id: string;
    guardian_id: string;
    relationship: StudentGuardian['relationship'];
    is_primary_contact?: boolean;
    is_emergency_contact?: boolean;
    can_pickup?: boolean;
    custody_rights?: StudentGuardian['custody_rights'];
    notes?: string;
}

// ============================================
// API Functions
// ============================================

/**
 * Fetch all guardians for an organization
 */
export async function fetchGuardians(organizationId?: string): Promise<Guardian[]> {
    const { data } = await backendApi.get('/guardians', {
        params: { organizationId }
    });
    return data;
}

/**
 * Fetch a single guardian by ID
 */
export async function fetchGuardianById(id: string): Promise<Guardian> {
    const { data } = await backendApi.get(`/guardians/${id}`);
    return data;
}

/**
 * Fetch guardians for a specific student
 */
export async function fetchGuardiansByStudent(studentId: string): Promise<Guardian[]> {
    const { data } = await backendApi.get(`/guardians/student/${studentId}`);
    return data;
}

/**
 * Create a new guardian
 */
export async function createGuardian(input: CreateGuardianInput): Promise<Guardian> {
    const { data } = await backendApi.post('/guardians', input);
    return data;
}

/**
 * Update an existing guardian
 */
export async function updateGuardian(id: string, input: Partial<CreateGuardianInput>): Promise<Guardian> {
    const { data } = await backendApi.patch(`/guardians/${id}`, input);
    return data;
}

/**
 * Delete a guardian
 */
export async function deleteGuardian(id: string): Promise<void> {
    await backendApi.delete(`/guardians/${id}`);
}

/**
 * Link a guardian to a student
 */
export async function linkGuardianToStudent(input: LinkGuardianInput): Promise<StudentGuardian> {
    const { data } = await backendApi.post('/guardians/link', input);
    return data;
}

/**
 * Unlink a guardian from a student
 */
export async function unlinkGuardianFromStudent(studentId: string, guardianId: string): Promise<void> {
    await backendApi.delete(`/guardians/link/${studentId}/${guardianId}`);
}

/**
 * Update a guardian-student link
 */
export async function updateGuardianStudentLink(
    linkId: string,
    updateData: Partial<LinkGuardianInput>
): Promise<StudentGuardian> {
    const { data } = await backendApi.patch(`/guardians/link/${linkId}`, updateData);
    return data;
}

// ============================================
// Parent-Student Links (Uses student_guardians table)
// Note: The original parent_student_links table doesn't exist in schema.
// These functions map to student_guardians functionality.
// ============================================

export interface ParentStudentLink {
    id: string;
    parent_id: string;
    student_id: string;
    tenant_id: string;
    relationship: 'mother' | 'father' | 'guardian' | 'other';
    is_primary: boolean;
    can_view_grades: boolean;
    can_view_attendance: boolean;
    can_view_fees: boolean;
    can_make_payments: boolean;
    created_at: string;
    updated_at: string;
}

export interface ParentStudentLinkInsert {
    parent_id: string;
    student_id: string;
    relationship: 'mother' | 'father' | 'guardian' | 'other';
    is_primary?: boolean;
    can_view_grades?: boolean;
    can_view_attendance?: boolean;
    can_view_fees?: boolean;
    can_make_payments?: boolean;
}

export interface ParentStudentLinkWithProfile extends ParentStudentLink {
    profiles?: {
        id: string;
        full_name: string;
        email: string;
        phone: string | null;
    };
}

/**
 * Fetch parent links for a student
 * Note: Maps to student_guardians table via guardians endpoint
 */
export async function fetchStudentParentLinks(
    studentId: string,
    _tenantId: string
): Promise<ParentStudentLinkWithProfile[]> {
    // Using guardian endpoint since parent_student_links doesn't exist
    const { data } = await backendApi.get(`/guardians/student/${studentId}`);
    // Transform guardians data to parent link format
    return data.map((g: Guardian & { student_guardians?: StudentGuardian[] }) => ({
        id: g.student_guardians?.[0]?.id || g.id,
        parent_id: g.user_id || g.id,
        student_id: studentId,
        tenant_id: g.tenant_id,
        relationship: g.student_guardians?.[0]?.relationship || 'guardian',
        is_primary: g.student_guardians?.[0]?.is_primary_contact || false,
        can_view_grades: true,
        can_view_attendance: true,
        can_view_fees: true,
        can_make_payments: true,
        created_at: g.created_at,
        updated_at: g.updated_at,
        profiles: {
            id: g.id,
            full_name: `${g.first_name} ${g.last_name}`,
            email: g.email || '',
            phone: g.phone_primary || null
        }
    }));
}

/**
 * Fetch students linked to a parent
 */
export async function fetchParentStudentLinks(parentId: string, _tenantId?: string) {
  const { data } = await backendApi.get(`/guardians/${parentId}/students`);
  return data;
}

/**
 * Check if parent-student link exists
 */
export async function checkParentStudentLinkExists(
    parentId: string,
    studentId: string,
    _tenantId: string
): Promise<boolean> {
    try {
        const links = await fetchStudentParentLinks(studentId, _tenantId);
        return links.some(link => link.parent_id === parentId);
    } catch {
        return false;
    }
}

/**
 * Unset primary links for student (except one)
 * Note: Handled by backend automatically when setting new primary
 */
export async function unsetPrimaryLinksForStudent(
  _studentId: string,
  _tenantId: string,
  _excludeParentId?: string
): Promise<void> {
  // Backend handles this automatically when setting new primary
}

/**
 * Create parent-student link
 * Note: Maps to guardian link functionality
 */
export async function createParentStudentLink(
    data: ParentStudentLinkInsert,
    _tenantId: string,
    _createdBy: string
): Promise<ParentStudentLink> {
    const linkInput: LinkGuardianInput = {
        student_id: data.student_id,
        guardian_id: data.parent_id,
        relationship: data.relationship,
        is_primary_contact: data.is_primary,
    };
    const result = await linkGuardianToStudent(linkInput);
    
    return {
        id: result.id,
        parent_id: result.guardian_id,
        student_id: result.student_id,
        tenant_id: result.tenant_id,
        relationship: result.relationship as ParentStudentLink['relationship'],
        is_primary: result.is_primary_contact,
        can_view_grades: true,
        can_view_attendance: true,
        can_view_fees: true,
        can_make_payments: true,
        created_at: result.created_at,
        updated_at: result.updated_at,
    };
}

/**
 * Update parent-student link
 */
export async function updateParentStudentLink(
    id: string,
    data: Partial<ParentStudentLinkInsert>,
    _tenantId: string
): Promise<ParentStudentLink> {
    const result = await updateGuardianStudentLink(id, {
        relationship: data.relationship,
        is_primary_contact: data.is_primary,
    });
    
    return {
        id: result.id,
        parent_id: result.guardian_id,
        student_id: result.student_id,
        tenant_id: result.tenant_id,
        relationship: result.relationship as ParentStudentLink['relationship'],
        is_primary: result.is_primary_contact,
        can_view_grades: true,
        can_view_attendance: true,
        can_view_fees: true,
        can_make_payments: true,
        created_at: result.created_at,
        updated_at: result.updated_at,
    };
}

/**
 * Get student ID from parent-student link
 */
export async function getParentStudentLinkStudentId(
  id: string,
  _tenantId?: string
): Promise<string | undefined> {
  try {
    const { data } = await backendApi.get<{ student_id: string }>(`/guardians/link/${id}`);
    return data?.student_id;
  } catch {
    return undefined;
  }
}

/**
 * Delete parent-student link
 */
export async function deleteParentStudentLink(id: string, _tenantId?: string): Promise<void> {
  await backendApi.delete(`/guardians/link/${id}`);
}
