/**
 * Guardians API - Parent-Student Links
 */

import { backendApi } from '../backendApi';
import type { Guardian, StudentGuardian, LinkGuardianInput } from './core';
import { linkGuardianToStudent, updateGuardianStudentLink } from './core';

// ============================================
// Parent-Student Links
// ============================================

export interface ParentStudentLink {
    id: string; parent_id: string; student_id: string; tenant_id: string;
    relationship: 'mother' | 'father' | 'guardian' | 'other';
    is_primary: boolean; can_view_grades: boolean; can_view_attendance: boolean;
    can_view_fees: boolean; can_make_payments: boolean; created_at: string; updated_at: string;
}

export interface ParentStudentLinkInsert {
    parent_id: string; student_id: string; relationship: 'mother' | 'father' | 'guardian' | 'other';
    is_primary?: boolean; can_view_grades?: boolean; can_view_attendance?: boolean;
    can_view_fees?: boolean; can_make_payments?: boolean;
}

export interface ParentStudentLinkWithProfile extends ParentStudentLink {
    profiles?: { id: string; full_name: string; email: string; phone: string | null };
}

export async function fetchStudentParentLinks(studentId: string, _tenantId: string): Promise<ParentStudentLinkWithProfile[]> {
    const { data } = await backendApi.get(`/guardians/student/${studentId}`);
    return data.map((g: Guardian & { student_guardians?: StudentGuardian[] }) => ({
        id: g.student_guardians?.[0]?.id || g.id, parent_id: g.user_id || g.id, student_id: studentId,
        tenant_id: g.tenant_id, relationship: g.student_guardians?.[0]?.relationship || 'guardian',
        is_primary: g.student_guardians?.[0]?.is_primary_contact || false,
        can_view_grades: true, can_view_attendance: true, can_view_fees: true, can_make_payments: true,
        created_at: g.created_at, updated_at: g.updated_at,
        profiles: { id: g.id, full_name: `${g.first_name} ${g.last_name}`, email: g.email || '', phone: g.phone_primary || null }
    }));
}

export async function fetchParentStudentLinks(parentId: string, _tenantId?: string) {
  const { data } = await backendApi.get(`/guardians/${parentId}/students`); return data;
}

export async function checkParentStudentLinkExists(parentId: string, studentId: string, _tenantId: string): Promise<boolean> {
    try { const links = await fetchStudentParentLinks(studentId, _tenantId); return links.some(link => link.parent_id === parentId); } catch { return false; }
}

export async function unsetPrimaryLinksForStudent(_studentId: string, _tenantId: string, _excludeParentId?: string): Promise<void> { /* Backend handles this */ }

export async function createParentStudentLink(data: ParentStudentLinkInsert, _tenantId: string, _createdBy: string): Promise<ParentStudentLink> {
    const linkInput: LinkGuardianInput = { student_id: data.student_id, guardian_id: data.parent_id, relationship: data.relationship, is_primary_contact: data.is_primary };
    const result = await linkGuardianToStudent(linkInput);
    return { id: result.id, parent_id: result.guardian_id, student_id: result.student_id, tenant_id: result.tenant_id, relationship: result.relationship as ParentStudentLink['relationship'], is_primary: result.is_primary_contact, can_view_grades: true, can_view_attendance: true, can_view_fees: true, can_make_payments: true, created_at: result.created_at, updated_at: result.updated_at };
}

export async function updateParentStudentLink(id: string, data: Partial<ParentStudentLinkInsert>, _tenantId: string): Promise<ParentStudentLink> {
    const result = await updateGuardianStudentLink(id, { relationship: data.relationship, is_primary_contact: data.is_primary });
    return { id: result.id, parent_id: result.guardian_id, student_id: result.student_id, tenant_id: result.tenant_id, relationship: result.relationship as ParentStudentLink['relationship'], is_primary: result.is_primary_contact, can_view_grades: true, can_view_attendance: true, can_view_fees: true, can_make_payments: true, created_at: result.created_at, updated_at: result.updated_at };
}

export async function getParentStudentLinkStudentId(id: string, _tenantId?: string): Promise<string | undefined> {
  try { const { data } = await backendApi.get<{ student_id: string }>(`/guardians/link/${id}`); return data?.student_id; } catch { return undefined; }
}

export async function deleteParentStudentLink(id: string, _tenantId?: string): Promise<void> { await backendApi.delete(`/guardians/link/${id}`); }
