/**
 * Subjects API Service
 *
 * Managing institution-level subject definitions.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import {
  fetchAllSubjectRows,
  fetchSubjectPageRows,
  type SubjectCategoryCount,
} from './subject-pages';

// ============================================================================
// TYPES
// ============================================================================

export interface Subject {
  id: string;
  tenant_id: string;
  code: string;
  name: string;
  description?: string | null;
  category: 'core' | 'elective' | 'co-curricular';
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SubjectWithUI extends Subject {
  subject_code: string;
  is_core: boolean;
  applicable_levels?: string[];
}

export interface OptionGroup {
  id: string;
  category: string;
  subjects_count: number;
}

export interface SubjectPage {
  items: SubjectWithUI[];
  meta: { total: number; page: number; limit: number; hasMore: boolean };
  categoryCounts: SubjectCategoryCount[];
}

const toSubjectWithUI = (subject: Subject): SubjectWithUI => ({
  ...subject,
  subject_code: subject.code,
  is_core: subject.category === 'core',
  applicable_levels: [],
});

export interface CreateSubjectInput {
  code: string;
  name: string;
  description?: string;
  category: 'core' | 'elective' | 'co-curricular';
  is_active?: boolean;
}

export interface CreateSubjectUIInput {
  subject_code: string;
  name: string;
  description?: string;
  category: Subject['category'];
}

// ============================================================================
// SUBJECT FUNCTIONS
// ============================================================================

/**
 * Fetch all subjects for a tenant
 */
export async function fetchSubjects(_tenantId?: string): Promise<SubjectWithUI[]> {
  const rows = await fetchAllSubjectRows<Subject>();
  return rows.map(toSubjectWithUI);
}

export async function fetchSubjectsPage(
  page: number,
  category?: string,
): Promise<SubjectPage> {
  const envelope = await fetchSubjectPageRows<Subject>({ page, limit: 50, category });
  return {
    items: envelope.data.map(toSubjectWithUI),
    meta: envelope.meta,
    categoryCounts: envelope.categoryCounts,
  };
}

/**
 * Create a new subject
 */
export async function createSubject(
  input: CreateSubjectUIInput,
  _tenantId?: string
): Promise<Subject> {
  const { data } = await backendApi.post<Subject>('/academic/subjects', {
    code: input.subject_code,
    name: input.name,
    description: input.description,
    category: input.category,
    is_active: true,
  });
  return data;
}

/**
 * Update an existing subject
 */
export async function updateSubject(
  id: string,
  updates: Partial<CreateSubjectUIInput>
): Promise<Subject> {
  const updateData: Record<string, unknown> = {};
  if (updates.subject_code) updateData.code = updates.subject_code;
  if (updates.name) updateData.name = updates.name;
  if (updates.description !== undefined) updateData.description = updates.description;
  if (updates.category !== undefined) updateData.category = updates.category;

  const { data } = await backendApi.patch<Subject>(`/academic/subjects/${id}`, updateData);
  return data;
}

/**
 * Delete a subject
 */
export async function deleteSubject(id: string): Promise<void> {
  await backendApi.delete(`/academic/subjects/${id}`);
}

/**
 * Fetch option groups (categories) for a tenant
 */
export async function fetchOptionGroups(_tenantId?: string): Promise<OptionGroup[]> {
  const page = await fetchSubjectPageRows<Subject>({ page: 1, limit: 1 });
  return page.categoryCounts.map(({ category, count }) => ({
    id: category, category, subjects_count: count,
  }));
}

/**
 * Fetch only active subjects for a tenant
 */
export async function fetchActiveSubjects(_tenantId?: string): Promise<Subject[]> {
  return fetchAllSubjectRows<Subject>({ isActive: true });
}

/**
 * Fetch subject categories with counts for a tenant
 */
export async function fetchSubjectCategories(_tenantId?: string) {
  const page = await fetchSubjectPageRows<Subject>({ page: 1, limit: 1 });
  return page.categoryCounts;
}

/**
 * Create a subject (simpler version)
 */
export async function createSubjectSimple(input: CreateSubjectInput): Promise<Subject> {
  // Tenant is derived server-side from the JWT (req.user.tenant_id); never forward
  // a client tenant_id — the backend ValidationPipe (forbidNonWhitelisted) rejects it.
  const { data } = await backendApi.post<Subject>('/academic/subjects', {
    code: input.code,
    name: input.name,
    description: input.description,
    category: input.category,
    is_active: true,
  });
  return data;
}

/**
 * Soft delete a subject (set is_active to false)
 */
export async function softDeleteSubject(id: string): Promise<void> {
  await backendApi.patch(`/academic/subjects/${id}`, { is_active: false });
}

/**
 * Update subject (simpler version)
 */
export async function updateSubjectSimple(
  id: string,
  updates: Partial<CreateSubjectInput>
): Promise<Subject> {
  const { data } = await backendApi.patch<Subject>(`/academic/subjects/${id}`, updates);
  return data;
}
