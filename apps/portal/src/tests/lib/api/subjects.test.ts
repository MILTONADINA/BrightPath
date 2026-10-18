/**
 * Tests for lib/api/subjects.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchSubjects,
  fetchSubjectsPage,
  createSubject,
  updateSubject,
  deleteSubject,
  fetchOptionGroups,
  fetchActiveSubjects,
  fetchSubjectCategories,
  createSubjectSimple,
  softDeleteSubject,
  updateSubjectSimple,
} from '@/lib/api/subjects';

const page = <T,>(data: T[], categoryCounts = [{ category: 'core', count: data.length }], total = data.length, pageNumber = 1, hasMore = false) => ({
  data: { data, meta: { total, page: pageNumber, limit: 100, hasMore }, categoryCounts },
});

describe('api/subjects', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue(page([]));
    mockPost.mockResolvedValue({ data: { id: 'new' } });
    mockPatch.mockResolvedValue({ data: { id: 'updated' } });
    mockDelete.mockResolvedValue({});
  });

  // ---- fetchSubjects ----

  it('fetchSubjects calls GET /academic/subjects and maps code to subject_code', async () => {
    mockGet.mockResolvedValue(page([{ id: 's1', code: 'MATH', name: 'Mathematics', category: 'core', is_active: true, tenant_id: 't1', created_at: '', updated_at: '' }]));
    const result = await fetchSubjects();
    expect(mockGet).toHaveBeenCalledWith('/academic/subjects', { params: { page: 1, limit: 100 } });
    expect(result[0].subject_code).toBe('MATH');
    expect(result[0].is_core).toBe(true);
  });

  it('fetchSubjects maps non-core category to is_core=false', async () => {
    mockGet.mockResolvedValue(page([{ id: 's2', code: 'ART', name: 'Art', category: 'elective', is_active: true, tenant_id: 't1', created_at: '', updated_at: '' }]));
    const result = await fetchSubjects();
    expect(result[0].is_core).toBe(false);
  });

  it('fetchSubjects returns empty array when data is empty', async () => {
    mockGet.mockResolvedValue(page([]));
    const result = await fetchSubjects();
    expect(result).toEqual([]);
  });

  // ---- createSubject ----

  it('createSubject forwards category=core', async () => {
    const subject = { id: 's1', code: 'ENG', name: 'English', category: 'core', is_active: true, tenant_id: 't1', created_at: '', updated_at: '' };
    mockPost.mockResolvedValue({ data: subject });
    const result = await createSubject({ subject_code: 'ENG', name: 'English', category: 'core' });
    expect(mockPost).toHaveBeenCalledWith('/academic/subjects', expect.objectContaining({
      code: 'ENG',
      name: 'English',
      category: 'core',
      is_active: true,
    }));
    expect(result.code).toBe('ENG');
  });

  it('createSubject forwards category=elective', async () => {
    mockPost.mockResolvedValue({ data: { id: 's2' } });
    await createSubject({ subject_code: 'ART', name: 'Art', category: 'elective' });
    expect(mockPost).toHaveBeenCalledWith('/academic/subjects', expect.objectContaining({
      category: 'elective',
    }));
  });

  it('createSubject preserves the selected co-curricular category', async () => {
    mockPost.mockResolvedValue({ data: { id: 's3' } });
    await createSubject({
      subject_code: 'DRAMA',
      name: 'Drama',
      category: 'co-curricular',
    } as Parameters<typeof createSubject>[0]);
    expect(mockPost).toHaveBeenCalledWith('/academic/subjects', expect.objectContaining({
      category: 'co-curricular',
    }));
  });

  // ---- updateSubject ----

  it('updateSubject calls PATCH /academic/subjects/:id mapping subject_code to code', async () => {
    const subject = { id: 's1', code: 'PHYS', name: 'Physics', category: 'core', is_active: true, tenant_id: 't1', created_at: '', updated_at: '' };
    mockPatch.mockResolvedValue({ data: subject });
    const result = await updateSubject('s1', { subject_code: 'PHYS', name: 'Physics' });
    expect(mockPatch).toHaveBeenCalledWith('/academic/subjects/s1', expect.objectContaining({ code: 'PHYS', name: 'Physics' }));
    expect(result.code).toBe('PHYS');
  });

  it('updateSubject includes description when provided', async () => {
    mockPatch.mockResolvedValue({ data: { id: 's1' } });
    await updateSubject('s1', { description: 'Updated description' });
    expect(mockPatch).toHaveBeenCalledWith('/academic/subjects/s1', expect.objectContaining({ description: 'Updated description' }));
  });

  it('updateSubject forwards category', async () => {
    mockPatch.mockResolvedValue({ data: { id: 's1' } });
    await updateSubject('s1', { category: 'elective' });
    expect(mockPatch).toHaveBeenCalledWith('/academic/subjects/s1', expect.objectContaining({ category: 'elective' }));
  });

  it('updateSubject forwards the selected category', async () => {
    mockPatch.mockResolvedValue({ data: { id: 's1' } });
    await updateSubject('s1', { category: 'co-curricular' } as Parameters<typeof updateSubject>[1]);
    expect(mockPatch).toHaveBeenCalledWith('/academic/subjects/s1', expect.objectContaining({
      category: 'co-curricular',
    }));
  });

  // ---- deleteSubject ----

  it('deleteSubject calls DELETE /academic/subjects/:id', async () => {
    await deleteSubject('s1');
    expect(mockDelete).toHaveBeenCalledWith('/academic/subjects/s1');
  });

  // ---- fetchOptionGroups ----

  it('fetchOptionGroups groups subjects by category and returns counts', async () => {
    mockGet.mockResolvedValue(page([], [
      { category: 'core', count: 2 },
      { category: 'elective', count: 1 },
    ]));
    const result = await fetchOptionGroups();
    expect(mockGet).toHaveBeenCalledWith('/academic/subjects', { params: { page: 1, limit: 1 } });
    const core = result.find((g) => g.category === 'core');
    expect(core?.subjects_count).toBe(2);
    const elective = result.find((g) => g.category === 'elective');
    expect(elective?.subjects_count).toBe(1);
  });

  // ---- fetchActiveSubjects ----

  it('fetchActiveSubjects calls GET /academic/subjects with isActive=true param', async () => {
    const subjects = [{ id: 's1', code: 'MATH', name: 'Math', category: 'core', is_active: true, tenant_id: 't1', created_at: '', updated_at: '' }];
    mockGet.mockResolvedValue(page(subjects));
    const result = await fetchActiveSubjects();
    expect(mockGet).toHaveBeenCalledWith('/academic/subjects', { params: { page: 1, limit: 100, isActive: 'true' } });
    expect(result[0].is_active).toBe(true);
  });

  // ---- fetchSubjectCategories ----

  it('fetchSubjectCategories returns categories with counts', async () => {
    mockGet.mockResolvedValue(page([], [
      { category: 'core', count: 2 },
      { category: 'elective', count: 1 },
    ]));
    const result = await fetchSubjectCategories();
    const core = result.find((c) => c.category === 'core');
    expect(core?.count).toBe(2);
  });

  it('reaches subject 201 and uses server category totals', async () => {
    const rows = (start: number, count: number) => Array.from({ length: count }, (_, index) => ({
      id: `s${start + index}`, code: `S${start + index}`, name: `Subject ${start + index}`,
      category: 'core' as const, is_active: true, tenant_id: 't1', created_at: '', updated_at: '',
    }));
    mockGet
      .mockResolvedValueOnce(page(rows(1, 100), [{ category: 'core', count: 201 }], 201, 1, true))
      .mockResolvedValueOnce(page(rows(101, 100), [{ category: 'core', count: 201 }], 201, 2, true))
      .mockResolvedValueOnce(page(rows(201, 1), [{ category: 'core', count: 201 }], 201, 3, false))
      .mockResolvedValueOnce({ data: { data: rows(201, 1), meta: { total: 201, page: 5, limit: 50, hasMore: false }, categoryCounts: [{ category: 'core', count: 201 }] } });

    const all = await fetchSubjects();
    const catalogPage = await fetchSubjectsPage(5, 'core');

    expect(all).toHaveLength(201);
    expect(all[200].id).toBe('s201');
    expect(catalogPage.meta.total).toBe(201);
    expect(catalogPage.categoryCounts).toEqual([{ category: 'core', count: 201 }]);
    expect(mockGet).toHaveBeenLastCalledWith('/academic/subjects', {
      params: { page: 5, limit: 50, category: 'core' },
    });
  });

  // ---- createSubjectSimple ----

  it('createSubjectSimple calls POST /academic/subjects with is_active=true', async () => {
    mockPost.mockResolvedValue({ data: { id: 's1', code: 'BIO', name: 'Biology' } });
    const result = await createSubjectSimple({ code: 'BIO', name: 'Biology', category: 'core' });
    expect(mockPost).toHaveBeenCalledWith('/academic/subjects', expect.objectContaining({ code: 'BIO', is_active: true }));
    expect(result.code).toBe('BIO');
  });

  it('createSubjectSimple never forwards a client tenant_id (backend forbidNonWhitelisted)', async () => {
    mockPost.mockResolvedValue({ data: { id: 's2', code: 'CHEM', name: 'Chemistry' } });
    // Even if a tenant_id is smuggled in at runtime, it must not reach the backend body.
    await createSubjectSimple({
      code: 'CHEM',
      name: 'Chemistry',
      category: 'core',
      tenant_id: 'attacker-tenant',
    } as Parameters<typeof createSubjectSimple>[0]);
    const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
    expect(body).not.toHaveProperty('tenant_id');
    expect(body).toEqual({
      code: 'CHEM',
      name: 'Chemistry',
      description: undefined,
      category: 'core',
      is_active: true,
    });
  });

  // ---- softDeleteSubject ----

  it('softDeleteSubject calls PATCH /academic/subjects/:id with is_active=false', async () => {
    mockPatch.mockResolvedValue({});
    await softDeleteSubject('s1');
    expect(mockPatch).toHaveBeenCalledWith('/academic/subjects/s1', { is_active: false });
  });

  // ---- updateSubjectSimple ----

  it('updateSubjectSimple calls PATCH /academic/subjects/:id with partial updates', async () => {
    mockPatch.mockResolvedValue({ data: { id: 's1', name: 'Advanced Math' } });
    const result = await updateSubjectSimple('s1', { name: 'Advanced Math' });
    expect(mockPatch).toHaveBeenCalledWith('/academic/subjects/s1', { name: 'Advanced Math' });
    expect(result.name).toBe('Advanced Math');
  });
});
