/**
 * Tests for lib/subjects.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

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
  getSubjectCatalog,
  getClassSubjects,
  createSubject,
  updateSubject,
  deleteSubject,
  getOptionGroups,
  createOptionGroup,
  getStudentSubjectEnrollments,
  enrollStudentInSubject,
  withdrawStudentFromSubject,
  validateOptionGroupSelections,
  autoEnrollCoreSubjects,
  type SubjectCatalog,
  type SubjectOptionGroup,
} from '@/lib/subjects';

const SAMPLE_SUBJECT: SubjectCatalog = {
  id: 'subj-1',
  tenant_id: 'tid',
  subject_code: 'MATH101',
  name: 'Mathematics',
  is_core: true,
  applicable_levels: ['Form 1', 'Form 2'],
  weighting: 1,
  created_at: '2025-01-01',
  updated_at: '2025-01-01',
};

const SAMPLE_GROUP: SubjectOptionGroup = {
  id: 'grp-1',
  tenant_id: 'tid',
  name: 'Sciences Option Group',
  min_selections: 2,
  max_selections: 3,
  applicable_levels: ['Form 3'],
  created_at: '2025-01-01',
  updated_at: '2025-01-01',
};

describe('getSubjectCatalog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns subjects from backend', async () => {
    mockGet.mockResolvedValue({ data: [SAMPLE_SUBJECT] });
    const result = await getSubjectCatalog();
    expect(result).toEqual([SAMPLE_SUBJECT]);
    expect(mockGet).toHaveBeenCalledWith('/academic/subjects');
  });

  it('returns empty array when data is null', async () => {
    mockGet.mockResolvedValue({ data: null });
    expect(await getSubjectCatalog()).toEqual([]);
  });
});

describe('getClassSubjects', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches subjects for a class with level param', async () => {
    mockGet.mockResolvedValue({ data: [SAMPLE_SUBJECT] });
    await getClassSubjects('class-1', 'Form 1');
    expect(mockGet).toHaveBeenCalledWith('/academic/classes/class-1/subjects', {
      params: { level: 'Form 1' },
    });
  });
});

describe('createSubject', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns success with subject on creation', async () => {
    mockPost.mockResolvedValue({ data: SAMPLE_SUBJECT });
    const result = await createSubject({
      subject_code: 'MATH101',
      name: 'Mathematics',
      applicable_levels: ['Form 1'],
    });
    expect(result.success).toBe(true);
    expect(result.subject).toEqual(SAMPLE_SUBJECT);
  });

  it('returns failure with error on exception', async () => {
    mockPost.mockRejectedValue(new Error('Duplicate code'));
    const result = await createSubject({ subject_code: 'X', name: 'X', applicable_levels: [] });
    expect(result.success).toBe(false);
    expect(result.error).toContain('Duplicate code');
  });
});

describe('updateSubject', () => {
  beforeEach(() => vi.clearAllMocks());

  it('patches the correct endpoint', async () => {
    mockPatch.mockResolvedValue({});
    const result = await updateSubject('subj-1', { name: 'Advanced Math' });
    expect(result.success).toBe(true);
    expect(mockPatch).toHaveBeenCalledWith('/academic/subjects/subj-1', { name: 'Advanced Math' });
  });

  it('returns failure on error', async () => {
    mockPatch.mockRejectedValue(new Error('Not found'));
    expect((await updateSubject('bad', {})).success).toBe(false);
  });
});

describe('deleteSubject', () => {
  beforeEach(() => vi.clearAllMocks());

  it('deletes the subject', async () => {
    mockDelete.mockResolvedValue({});
    const result = await deleteSubject('subj-1');
    expect(result.success).toBe(true);
    expect(mockDelete).toHaveBeenCalledWith('/academic/subjects/subj-1');
  });

  it('returns failure on error', async () => {
    mockDelete.mockRejectedValue(new Error('Forbidden'));
    expect((await deleteSubject('subj-1')).success).toBe(false);
  });
});

describe('getOptionGroups', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches option groups', async () => {
    mockGet.mockResolvedValue({ data: [SAMPLE_GROUP] });
    const result = await getOptionGroups();
    expect(result).toEqual([SAMPLE_GROUP]);
    expect(mockGet).toHaveBeenCalledWith('/academic/subjects/option-groups');
  });

  it('returns empty array when null', async () => {
    mockGet.mockResolvedValue({ data: null });
    expect(await getOptionGroups()).toEqual([]);
  });
});

describe('createOptionGroup', () => {
  beforeEach(() => vi.clearAllMocks());

  it('creates and returns the group', async () => {
    mockPost.mockResolvedValue({ data: SAMPLE_GROUP });
    const result = await createOptionGroup({
      name: 'Sciences',
      min_selections: 2,
      max_selections: 3,
      applicable_levels: ['Form 3'],
    });
    expect(result.success).toBe(true);
    expect(result.group).toEqual(SAMPLE_GROUP);
  });
});

describe('getStudentSubjectEnrollments', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches enrollments for a student', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await getStudentSubjectEnrollments('stu-1');
    expect(mockGet).toHaveBeenCalledWith('/students/stu-1/subject-enrollments');
  });
});

describe('enrollStudentInSubject', () => {
  beforeEach(() => vi.clearAllMocks());

  it('posts enrollment and returns success', async () => {
    const enrollment = { id: 'enr-1', student_id: 'stu-1', subject_code: 'MATH101', tenant_id: 'tid', enrolled_at: '2025-01-01', locked: false, created_at: '2025-01-01', updated_at: '2025-01-01' };
    mockPost.mockResolvedValue({ data: enrollment });
    const result = await enrollStudentInSubject('stu-1', 'MATH101');
    expect(result.success).toBe(true);
    expect(result.enrollment?.subject_code).toBe('MATH101');
  });

  it('passes optionalGroupId when provided', async () => {
    mockPost.mockResolvedValue({ data: {} });
    await enrollStudentInSubject('stu-1', 'BIO101', 'grp-1');
    const body = mockPost.mock.calls[0][1];
    expect(body.optionalGroupId).toBe('grp-1');
  });
});

describe('withdrawStudentFromSubject', () => {
  beforeEach(() => vi.clearAllMocks());

  it('posts to the withdraw endpoint', async () => {
    mockPost.mockResolvedValue({});
    const result = await withdrawStudentFromSubject('enr-1', 'Changed course');
    expect(result.success).toBe(true);
    expect(mockPost).toHaveBeenCalledWith(
      '/academic/subjects/enrollments/enr-1/withdraw',
      { reason: 'Changed course' },
    );
  });
});

describe('validateOptionGroupSelections', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns valid result from backend', async () => {
    mockPost.mockResolvedValue({ data: { valid: true } });
    const result = await validateOptionGroupSelections('stu-1', 'grp-1');
    expect(result.valid).toBe(true);
  });

  it('returns invalid result with errors', async () => {
    mockPost.mockResolvedValue({
      data: { valid: false, errors: [{ field: 'group', message: 'Too few selections' }] },
    });
    const result = await validateOptionGroupSelections('stu-1', 'grp-1');
    expect(result.valid).toBe(false);
    expect(result.errors?.[0].message).toContain('few');
  });

  it('returns invalid when data is null', async () => {
    mockPost.mockResolvedValue({ data: null });
    const result = await validateOptionGroupSelections('stu-1', 'grp-1');
    expect(result.valid).toBe(false);
  });
});

describe('autoEnrollCoreSubjects', () => {
  beforeEach(() => vi.clearAllMocks());

  it('posts and returns success', async () => {
    mockPost.mockResolvedValue({});
    const result = await autoEnrollCoreSubjects('stu-1', 'class-1');
    expect(result.success).toBe(true);
    expect(mockPost).toHaveBeenCalledWith('/students/stu-1/auto-enroll-core', { classId: 'class-1' });
  });

  it('returns failure on error', async () => {
    mockPost.mockRejectedValue(new Error('Class not found'));
    const result = await autoEnrollCoreSubjects('stu-1', 'bad-class');
    expect(result.success).toBe(false);
    expect(result.error).toContain('Class not found');
  });
});
