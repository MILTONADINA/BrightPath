/**
 * Tests for institution.ts — KCPE Prep, JSS Practical Assessments, Career Exploration,
 * BECE Prep, Form Rankings/Streams, Prefect Board
 *
 * Covers functions not tested by institution.test.ts or institution-extended.test.ts.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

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
  // KCPE
  fetchKCPEPrepModules,
  fetchKCPEStudentProgress,
  updateKCPEStudentProgress,
  getKCPEStats,
  // JSS Practical
  fetchJSSPracticalAssessments,
  createJSSPracticalAssessment,
  fetchJSSPracticalScores,
  recordJSSPracticalScore,
  // Career Exploration
  fetchCareerExplorationActivities,
  createCareerExplorationActivity,
  fetchStudentCareerInterests,
  recordStudentCareerInterest,
  // BECE
  fetchBECEPrepModules,
  // Form Rankings/Streams
  fetchFormRankingHistory,
  fetchFormStreamsWithTenant,
  fetchSubjectCombinationsWithTenant,
  // Prefect Board
  fetchPrefectBoard,
  appointPrefectBoardMember,
  removePrefectBoardMember,
  fetchPrefectDutyRoster,
  createPrefectDutyAssignment,
} from '@/lib/api/institution';

describe('Institution API — KCPE Prep', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetchKCPEPrepModules without subject filter', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'k1', topic: 'Algebra' }] });
    const result = await fetchKCPEPrepModules('t1');
    expect(mockGet).toHaveBeenCalledWith('/institution/primary/kcpe-prep/modules', { params: undefined });
    expect(result[0].topic).toBe('Algebra');
  });

  it('fetchKCPEPrepModules with subject filter', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchKCPEPrepModules('t1', 'mathematics');
    expect(mockGet).toHaveBeenCalledWith('/institution/primary/kcpe-prep/modules', { params: { subject: 'mathematics' } });
  });

  it('fetchKCPEStudentProgress calls GET', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'p1', status: 'in_progress' }] });
    const result = await fetchKCPEStudentProgress('t1', 's1');
    expect(mockGet).toHaveBeenCalledWith('/institution/primary/kcpe-prep/students/s1/progress');
    expect(result[0].status).toBe('in_progress');
  });

  it('updateKCPEStudentProgress calls PATCH', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'p1', status: 'completed', score: 85 } });
    const result = await updateKCPEStudentProgress('t1', 's1', 'm1', { status: 'completed', score: 85 });
    expect(mockPatch).toHaveBeenCalledWith(
      '/institution/primary/kcpe-prep/students/s1/modules/m1/progress',
      { status: 'completed', score: 85 }
    );
    expect(result.score).toBe(85);
  });

  it('getKCPEStats without studentId', async () => {
    const stats = { totalModules: 20, completedModules: 15, progressPercent: 75, averageScore: 80 };
    mockGet.mockResolvedValue({ data: stats });
    const result = await getKCPEStats('t1');
    expect(mockGet).toHaveBeenCalledWith('/institution/primary/kcpe-prep/stats', { params: undefined });
    expect(result.progressPercent).toBe(75);
  });

  it('getKCPEStats with studentId', async () => {
    mockGet.mockResolvedValue({ data: { totalModules: 10, completedModules: 5, progressPercent: 50, averageScore: 70 } });
    await getKCPEStats('t1', 's1');
    expect(mockGet).toHaveBeenCalledWith('/institution/primary/kcpe-prep/stats', { params: { studentId: 's1' } });
  });
});

describe('Institution API — JSS Practical Assessments', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetchJSSPracticalAssessments calls GET', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'jpa1', subject: 'Science' }] });
    const result = await fetchJSSPracticalAssessments('t1');
    expect(mockGet).toHaveBeenCalledWith('/institution/junior-secondary/practical-assessments');
    expect(result[0].subject).toBe('Science');
  });

  it('createJSSPracticalAssessment calls POST', async () => {
    const input = { subject: 'Science', assessment_name: 'Lab Work', max_score: 50, assessment_date: '2026-04-08', created_by: 'teacher1' };
    mockPost.mockResolvedValue({ data: { id: 'jpa2', ...input } });
    const result = await createJSSPracticalAssessment('t1', input);
    expect(mockPost).toHaveBeenCalledWith('/institution/junior-secondary/practical-assessments', input);
    expect(result.id).toBe('jpa2');
  });

  it('fetchJSSPracticalScores calls GET', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'jps1', score: 45 }] });
    const result = await fetchJSSPracticalScores('t1', 'jpa1');
    expect(mockGet).toHaveBeenCalledWith('/institution/junior-secondary/practical-assessments/jpa1/scores');
    expect(result[0].score).toBe(45);
  });

  it('recordJSSPracticalScore calls POST', async () => {
    mockPost.mockResolvedValue({ data: { id: 'jps2', score: 40, teacher_comments: 'Good' } });
    const result = await recordJSSPracticalScore('t1', 'jpa1', 's1', 40, 'Good');
    expect(mockPost).toHaveBeenCalledWith(
      '/institution/junior-secondary/practical-assessments/jpa1/scores',
      { studentId: 's1', score: 40, teacher_comments: 'Good' }
    );
    expect(result.teacher_comments).toBe('Good');
  });
});

describe('Institution API — Career Exploration', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetchCareerExplorationActivities without filter', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'ce1', title: 'Career Talk' }] });
    const result = await fetchCareerExplorationActivities('t1');
    expect(mockGet).toHaveBeenCalledWith(
      '/institution/junior-secondary/career-exploration/activities',
      { params: undefined }
    );
    expect(result[0].title).toBe('Career Talk');
  });

  it('fetchCareerExplorationActivities with upcoming filter', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchCareerExplorationActivities('t1', true);
    expect(mockGet).toHaveBeenCalledWith(
      '/institution/junior-secondary/career-exploration/activities',
      { params: { upcoming: true } }
    );
  });

  it('createCareerExplorationActivity calls POST', async () => {
    const input = {
      activity_type: 'career_talk' as const,
      title: 'Engineering Careers',
      date: '2026-05-01',
      is_completed: false,
    };
    mockPost.mockResolvedValue({ data: { id: 'ce2', ...input } });
    const result = await createCareerExplorationActivity('t1', input);
    expect(mockPost).toHaveBeenCalledWith(
      '/institution/junior-secondary/career-exploration/activities',
      input
    );
    expect(result.id).toBe('ce2');
  });

  it('fetchStudentCareerInterests calls GET', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'ci1', career_cluster: 'STEM', interest_level: 'high' }] });
    const result = await fetchStudentCareerInterests('t1', 's1');
    expect(mockGet).toHaveBeenCalledWith(
      '/institution/junior-secondary/career-exploration/students/s1/interests'
    );
    expect(result[0].career_cluster).toBe('STEM');
  });

  it('recordStudentCareerInterest calls POST', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ci2', career_cluster: 'Arts', interest_level: 'medium' } });
    const result = await recordStudentCareerInterest('t1', 's1', 'Arts', 'medium', 'Likes painting');
    expect(mockPost).toHaveBeenCalledWith(
      '/institution/junior-secondary/career-exploration/students/s1/interests',
      { career_cluster: 'Arts', interest_level: 'medium', notes: 'Likes painting' }
    );
    expect(result.interest_level).toBe('medium');
  });
});

describe('Institution API — BECE Prep', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetchBECEPrepModules without subject filter', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'b1', topic: 'Photosynthesis' }] });
    const result = await fetchBECEPrepModules('t1');
    expect(mockGet).toHaveBeenCalledWith('/institution/junior-secondary/bece-prep/modules', { params: undefined });
    expect(result[0].topic).toBe('Photosynthesis');
  });

  it('fetchBECEPrepModules with subject filter', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchBECEPrepModules('t1', 'science');
    expect(mockGet).toHaveBeenCalledWith('/institution/junior-secondary/bece-prep/modules', { params: { subject: 'science' } });
  });
});

describe('Institution API — Form Rankings & Streams', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetchFormRankingHistory without filters', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'fr1', rank_in_form: 1 }] });
    const result = await fetchFormRankingHistory('t1');
    expect(mockGet).toHaveBeenCalledWith('/institution/secondary/form-rankings', { params: undefined });
    expect(result[0].rank_in_form).toBe(1);
  });

  it('fetchFormRankingHistory with filters', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchFormRankingHistory('t1', { formLevel: 3, termId: 'term1' });
    expect(mockGet).toHaveBeenCalledWith('/institution/secondary/form-rankings', { params: { formLevel: 3, termId: 'term1' } });
  });

  it('fetchFormStreamsWithTenant calls GET', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'fs1', name: 'Form 3A' }] });
    const result = await fetchFormStreamsWithTenant('t1', 'ay1', 3);
    expect(mockGet).toHaveBeenCalledWith('/institution/secondary/form-streams', { params: { academicYearId: 'ay1', formLevel: 3 } });
    expect(result[0].name).toBe('Form 3A');
  });

  it('fetchSubjectCombinationsWithTenant without streamType', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchSubjectCombinationsWithTenant('t1');
    expect(mockGet).toHaveBeenCalledWith('/institution/secondary/combinations', { params: undefined });
  });

  it('fetchSubjectCombinationsWithTenant with streamType', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'sc1' }] });
    await fetchSubjectCombinationsWithTenant('t1', 'science');
    expect(mockGet).toHaveBeenCalledWith('/institution/secondary/combinations', { params: { streamType: 'science' } });
  });
});

describe('Institution API — Prefect Board', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetchPrefectBoard calls GET with params', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'pb1', position: 'Head Prefect' }] });
    const result = await fetchPrefectBoard('t1', 'ay1', 'school');
    expect(mockGet).toHaveBeenCalledWith('/institution/secondary/prefect-board', { params: { academicYearId: 'ay1', category: 'school' } });
    expect(result[0].position).toBe('Head Prefect');
  });

  it('fetchPrefectBoard without category', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchPrefectBoard('t1', 'ay1');
    expect(mockGet).toHaveBeenCalledWith('/institution/secondary/prefect-board', { params: { academicYearId: 'ay1', category: undefined } });
  });

  it('appointPrefectBoardMember calls POST', async () => {
    const input = {
      academic_year_id: 'ay1',
      student_id: 's1',
      position: 'Head Prefect',
      category: 'school' as const,
      appointed_date: '2026-01-15',
      is_active: true,
    };
    mockPost.mockResolvedValue({ data: { id: 'pb2', ...input } });
    const result = await appointPrefectBoardMember('t1', input);
    expect(mockPost).toHaveBeenCalledWith('/institution/secondary/prefect-board', input);
    expect(result.id).toBe('pb2');
  });

  it('removePrefectBoardMember calls DELETE', async () => {
    mockDelete.mockResolvedValue({});
    await removePrefectBoardMember('pb1');
    expect(mockDelete).toHaveBeenCalledWith('/institution/secondary/prefect-board/pb1');
  });

  it('fetchPrefectDutyRoster calls GET with optional filters', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'pd1', duty_type: 'Gate' }] });
    const result = await fetchPrefectDutyRoster('t1', { startDate: '2026-04-01', endDate: '2026-04-30' });
    expect(mockGet).toHaveBeenCalledWith('/institution/secondary/prefect-duties', { params: { startDate: '2026-04-01', endDate: '2026-04-30' } });
    expect(result[0].duty_type).toBe('Gate');
  });

  it('fetchPrefectDutyRoster without filters', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchPrefectDutyRoster('t1');
    expect(mockGet).toHaveBeenCalledWith('/institution/secondary/prefect-duties', { params: undefined });
  });

  it('createPrefectDutyAssignment calls POST', async () => {
    const input = {
      prefect_id: 'pb1',
      duty_date: '2026-04-10',
      duty_type: 'Assembly',
      is_completed: false,
    };
    mockPost.mockResolvedValue({ data: { id: 'pd2', ...input } });
    const result = await createPrefectDutyAssignment('t1', input);
    expect(mockPost).toHaveBeenCalledWith('/institution/secondary/prefect-duties', input);
    expect(result.id).toBe('pd2');
  });
});
