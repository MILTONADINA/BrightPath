/**
 * Guardians API - Parent-Student Links
 *
 * Feature 21 (P-02, matrix rule R4/R23): a link carries no implicit authority.
 * The four capability flags are derived from the relationship's live purposes
 * and from nothing else — `guardian` projects attendance and the learner
 * summary, `payer` projects fees and payments, and grades are denied to every
 * guardian in the first profile (feature-01 FR-014). A row that carries no
 * purposes (the legacy endpoint does not emit them yet) therefore shows no
 * grant at all. The old mapper hard-coded all four flags to `true`, which told
 * the screen a payer could read attendance and a guardian could see grades.
 */

import { backendApi } from '../backendApi';
import type { Guardian, StudentGuardian, LinkGuardianInput } from './core';
import { linkGuardianToStudent, updateGuardianStudentLink } from './core';
import { learnerCapabilities } from '@/lib/relationships/learner-purposes';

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

/** `student_guardians` row plus the live purposes, when the server sends them. */
type LinkRow = StudentGuardian & { purposes?: readonly string[] };

/** The capability flags one relationship's purposes project. */
export function parentLinkCapabilityFlags(purposes: readonly string[] | null | undefined) {
    const capabilities = learnerCapabilities(purposes);
    return {
        can_view_grades: capabilities.canViewGrades,
        can_view_attendance: capabilities.canViewAttendance,
        can_view_fees: capabilities.canViewFees,
        can_make_payments: capabilities.canMakePayments,
    };
}

export async function fetchStudentParentLinks(studentId: string, _tenantId: string): Promise<ParentStudentLinkWithProfile[]> {
    const { data } = await backendApi.get(`/guardians/student/${studentId}`);
    return data.map((g: Guardian & { student_guardians?: LinkRow[] }) => {
        const link = g.student_guardians?.[0];
        return {
            id: link?.id || g.id, parent_id: g.user_id || g.id, student_id: studentId,
            tenant_id: g.tenant_id, relationship: link?.relationship || 'guardian',
            is_primary: link?.is_primary_contact || false,
            ...parentLinkCapabilityFlags(link?.purposes),
            created_at: g.created_at, updated_at: g.updated_at,
            profiles: { id: g.id, full_name: `${g.first_name} ${g.last_name}`, email: g.email || '', phone: g.phone_primary || null }
        };
    });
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
    const result: LinkRow = await linkGuardianToStudent(linkInput);
    return { id: result.id, parent_id: result.guardian_id, student_id: result.student_id, tenant_id: result.tenant_id, relationship: result.relationship as ParentStudentLink['relationship'], is_primary: result.is_primary_contact, ...parentLinkCapabilityFlags(result.purposes), created_at: result.created_at, updated_at: result.updated_at };
}

export async function updateParentStudentLink(id: string, data: Partial<ParentStudentLinkInsert>, _tenantId: string): Promise<ParentStudentLink> {
    const result: LinkRow = await updateGuardianStudentLink(id, { relationship: data.relationship, is_primary_contact: data.is_primary });
    return { id: result.id, parent_id: result.guardian_id, student_id: result.student_id, tenant_id: result.tenant_id, relationship: result.relationship as ParentStudentLink['relationship'], is_primary: result.is_primary_contact, ...parentLinkCapabilityFlags(result.purposes), created_at: result.created_at, updated_at: result.updated_at };
}

export async function deleteParentStudentLink(id: string, _tenantId?: string): Promise<void> { await backendApi.delete(`/guardians/link/${id}`); }
