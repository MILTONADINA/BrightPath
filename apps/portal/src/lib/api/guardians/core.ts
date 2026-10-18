/**
 * Guardians API - Types, CRUD & Student Links
 */

import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';

// ============================================
// Types
// ============================================

export interface Guardian {
    id: string; tenant_id: string; organization_id?: string; user_id?: string;
    title?: 'Mr' | 'Mrs' | 'Ms' | 'Dr' | 'Prof' | 'Rev'; first_name: string; last_name: string;
    phone_primary: string; phone_secondary?: string; email?: string; address?: string; city?: string;
    postal_code?: string; occupation?: string; employer?: string; work_phone?: string;
    national_id?: string; photo_url?: string; preferred_language: string;
    preferred_contact_method: 'sms' | 'email' | 'phone_call' | 'whatsapp' | 'in_app';
    sms_opt_in: boolean; email_opt_in: boolean; created_at: string; updated_at: string;
}

export interface StudentGuardian {
    id: string; tenant_id: string; student_id: string; guardian_id: string;
    relationship: 'mother' | 'father' | 'guardian' | 'grandmother' | 'grandfather' | 'aunt' | 'uncle' | 'sibling' | 'other';
    is_primary_contact: boolean; is_emergency_contact: boolean; can_pickup: boolean;
    custody_rights?: 'full' | 'partial' | 'none'; notes?: string;
    created_at: string; updated_at: string; guardian?: Guardian;
}

export interface CreateGuardianInput {
    title?: Guardian['title']; first_name: string; last_name: string; phone_primary: string;
    phone_secondary?: string; email?: string; address?: string; city?: string; postal_code?: string;
    occupation?: string; employer?: string; work_phone?: string; national_id?: string;
    preferred_language?: string; preferred_contact_method?: Guardian['preferred_contact_method'];
    sms_opt_in?: boolean; email_opt_in?: boolean;
}

export interface LinkGuardianInput {
    student_id: string; guardian_id: string; relationship: StudentGuardian['relationship'];
    is_primary_contact?: boolean; is_emergency_contact?: boolean; can_pickup?: boolean;
    custody_rights?: StudentGuardian['custody_rights']; notes?: string;
}

// ============================================
// API Functions
// ============================================

export async function fetchGuardians(organizationId?: string): Promise<Guardian[]> {
    return fetchAllRows<Guardian>((after) => backendApi.get('/guardians', {
        params: { organizationId, limit: 100, after },
    }), { resource: 'Guardian register' });
}
export async function fetchGuardianById(id: string): Promise<Guardian> { const { data } = await backendApi.get(`/guardians/${id}`); return data; }
export async function fetchGuardiansByStudent(studentId: string): Promise<Guardian[]> { const { data } = await backendApi.get(`/guardians/student/${studentId}`); return data; }
export async function createGuardian(input: CreateGuardianInput): Promise<Guardian> { const { data } = await backendApi.post('/guardians', input); return data; }
export async function updateGuardian(id: string, input: Partial<CreateGuardianInput>): Promise<Guardian> { const { data } = await backendApi.patch(`/guardians/${id}`, input); return data; }
export async function deleteGuardian(id: string): Promise<void> { await backendApi.delete(`/guardians/${id}`); }

export async function linkGuardianToStudent(input: LinkGuardianInput): Promise<StudentGuardian> { const { data } = await backendApi.post('/guardians/link', input); return data; }
export async function unlinkGuardianFromStudent(studentId: string, guardianId: string): Promise<void> { await backendApi.delete(`/guardians/link/${studentId}/${guardianId}`); }
export async function updateGuardianStudentLink(linkId: string, updateData: Partial<LinkGuardianInput>): Promise<StudentGuardian> { const { data } = await backendApi.patch(`/guardians/link/${linkId}`, updateData); return data; }
