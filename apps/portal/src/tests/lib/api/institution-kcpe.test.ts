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

  it('fetchKCPEPrepModules without subject filter hits the real GET /kcpe-prep route', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'k1', topic: 'Algebra' }] });
    const result = await fetchKCPEPrepModules('t1');
    expect(mockGet).toHaveBeenCalledWith('/institution/primary/kcpe-prep', { params: undefined });
    expect(result[0].topic).toBe('Algebra');
  });

  it('fetchKCPEPrepModules with subject filter passes ?subject=', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchKCPEPrepModules('t1', 'mathematics');
    expect(mockGet).toHaveBeenCalledWith('/institution/primary/kcpe-prep', { params: { subject: 'mathematics' } });
  });

  it('fetchKCPEStudentProgress hits GET /kcpe-progress with ?student_id=', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'p1', status: 'in_progress' }] });
    const result = await fetchKCPEStudentProgress('t1', 's1');
    expect(mockGet).toHaveBeenCalledWith('/institution/primary/kcpe-progress', { params: { student_id: 's1' } });
    expect(result[0].status).toBe('in_progress');
  });

  it('updateKCPEStudentProgress PATCHes /kcpe-progress with whitelisted body ids', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'p1', status: 'completed', score: 85 } });
    const result = await updateKCPEStudentProgress('t1', 's1', 'm1', {
      is_complete: true,
      progress_percentage: 100,
    });
    expect(mockPatch).toHaveBeenCalledWith(
      '/institution/primary/kcpe-progress',
      { student_id: 's1', module_id: 'm1', is_complete: true, progress_percentage: 100 }
    );
    expect(result.score).toBe(85);
  });

  it('getKCPEStats omits the optional student filter and maps backend fields', async () => {
    const stats = { averageScore: 80, modulesCompleted: 15, totalModules: 20, topSubject: 'Math', weakestSubject: 'Sci' };
    mockGet.mockResolvedValue({ data: stats });
    const result = await getKCPEStats('t1');
    expect(mockGet).toHaveBeenCalledWith('/institution/primary/kcpe-stats', {
      params: undefined,
    });
    expect(result.totalModules).toBe(20);
    expect(result.completedModules).toBe(15);
    expect(result.averageScore).toBe(80);
    expect(result.progressPercent).toBe(75);
  });

  it('getKCPEStats forwards an optional student filter using the backend field name', async () => {
    mockGet.mockResolvedValue({ data: { averageScore: 70, modulesCompleted: 5, totalModules: 10 } });
    const result = await getKCPEStats('t1', 's1');
    expect(mockGet).toHaveBeenCalledWith('/institution/primary/kcpe-stats', {
      params: { student_id: 's1' },
    });
    expect(result.progressPercent).toBe(50);
  });

  it('getKCPEStats returns 0% progress when totalModules is 0', async () => {
    mockGet.mockResolvedValue({ data: { averageScore: 0, modulesCompleted: 0, totalModules: 0 } });
    const result = await getKCPEStats('t1');
    expect(result.progressPercent).toBe(0);
  });
});

describe('Institution API — JSS Practical Assessments', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetchJSSPracticalAssessments calls the flat jss route', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'jpa1', subject: 'Science' }] });
    const result = await fetchJSSPracticalAssessments('t1');
    expect(mockGet).toHaveBeenCalledWith('/institution/jss/practical-assessments');
    expect(result[0].subject).toBe('Science');
  });

  it('createJSSPracticalAssessment maps onto CreatePracticalAssessmentDto', async () => {
    const input = { subject: 'Science', assessment_name: 'Lab Work', description: 'Bunsen burner safety', max_score: 50, assessment_date: '2026-04-08', created_by: 'teacher1' };
    mockPost.mockResolvedValue({ data: { id: 'jpa2', ...input } });
    const result = await createJSSPracticalAssessment('t1', input);
    expect(mockPost).toHaveBeenCalledWith('/institution/jss/practical-assessments', {
      name: 'Lab Work',
      subject: 'Science',
      description: 'Bunsen burner safety',
      max_score: 50,
      due_date: '2026-04-08',
    });
    expect(result.id).toBe('jpa2');
  });

  it('fetchJSSPracticalScores uses the flat practical-scores route with assessment_id query', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'jps1', score: 45 }] });
    const result = await fetchJSSPracticalScores('t1', 'jpa1');
    expect(mockGet).toHaveBeenCalledWith('/institution/jss/practical-scores', { params: { assessment_id: 'jpa1' } });
    expect(result[0].score).toBe(45);
  });

  it('recordJSSPracticalScore maps onto RecordPracticalScoreDto', async () => {
    mockPost.mockResolvedValue({ data: { id: 'jps2', score: 40, teacher_comments: 'Good' } });
    const result = await recordJSSPracticalScore('t1', 'jpa1', 's1', 40, 'Good');
    expect(mockPost).toHaveBeenCalledWith(
      '/institution/jss/practical-scores',
      { assessment_id: 'jpa1', student_id: 's1', score: 40, feedback: 'Good' }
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
      '/institution/jss/career-exploration',
      { params: undefined }
    );
    expect(result[0].title).toBe('Career Talk');
  });

  it('fetchCareerExplorationActivities with upcoming filter', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchCareerExplorationActivities('t1', true);
    expect(mockGet).toHaveBeenCalledWith(
      '/institution/jss/career-exploration',
      { params: { upcoming: true } }
    );
  });

  it('createCareerExplorationActivity maps onto CreateCareerActivityDto', async () => {
    const input = {
      activity_type: 'career_talk' as const,
      title: 'Engineering Careers',
      description: 'Guest speaker',
      career_cluster: 'engineering',
      date: '2026-05-01',
      is_completed: false,
    };
    mockPost.mockResolvedValue({ data: { id: 'ce2', ...input } });
    const result = await createCareerExplorationActivity('t1', input);
    expect(mockPost).toHaveBeenCalledWith(
      '/institution/jss/career-exploration',
      {
        name: 'Engineering Careers',
        category: 'engineering',
        description: 'Guest speaker',
        activity_type: 'career_talk',
        facilitator: undefined,
        activity_date: '2026-05-01',
      }
    );
    expect(result.id).toBe('ce2');
  });

  it('fetchStudentCareerInterests uses the flat career-interests route with student_id query', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'ci1', career_cluster: 'STEM', interest_level: 'high' }] });
    const result = await fetchStudentCareerInterests('t1', 's1');
    expect(mockGet).toHaveBeenCalledWith(
      '/institution/jss/career-interests',
      { params: { student_id: 's1' } }
    );
    expect(result[0].career_cluster).toBe('STEM');
  });

  it('recordStudentCareerInterest maps cluster->interest and folds level into notes', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ci2', career_cluster: 'Arts', interest_level: 'medium' } });
    const result = await recordStudentCareerInterest('t1', 's1', 'Arts', 'medium', 'Likes painting');
    expect(mockPost).toHaveBeenCalledWith(
      '/institution/jss/career-interests',
      { student_id: 's1', interest: 'Arts', notes: 'Interest level: medium — Likes painting' }
    );
    expect(result.career_cluster).toBe('Arts');
  });

  it('recordStudentCareerInterest composes notes when no free-text note is supplied', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ci3' } });
    await recordStudentCareerInterest('t1', 's2', 'Health', 'low');
    expect(mockPost).toHaveBeenCalledWith(
      '/institution/jss/career-interests',
      { student_id: 's2', interest: 'Health', notes: 'Interest level: low' }
    );
  });
});

describe('Institution API — BECE Prep', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetchBECEPrepModules degrades to an empty list (no backend route exists)', async () => {
    const result = await fetchBECEPrepModules('t1');
    expect(result).toEqual([]);
    // Must NOT fire a doomed network request that would 404.
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('fetchBECEPrepModules ignores the subject filter and still returns empty', async () => {
    const result = await fetchBECEPrepModules('t1', 'science');
    expect(result).toEqual([]);
    expect(mockGet).not.toHaveBeenCalled();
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
    mockGet.mockResolvedValue({ data: [{ id: 'fs1', stream_name: 'Form 3A' }] });
    const result = await fetchFormStreamsWithTenant('t1', 'ay1', 3);
    expect(mockGet).toHaveBeenCalledWith('/institution/secondary/form-streams', { params: { academicYearId: 'ay1', formLevel: 3 } });
    expect(result[0].stream_name).toBe('Form 3A');
  });

  it('fetchSubjectCombinationsWithTenant without streamType', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchSubjectCombinationsWithTenant('t1');
    expect(mockGet).toHaveBeenCalledWith('/institution/secondary/subject-combinations', { params: undefined });
  });

  it('fetchSubjectCombinationsWithTenant with streamType', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'sc1' }] });
    await fetchSubjectCombinationsWithTenant('t1', 'science');
    expect(mockGet).toHaveBeenCalledWith('/institution/secondary/subject-combinations', { params: { streamType: 'science' } });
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

  it('appointPrefectBoardMember maps to AppointPrefectDto (whitelist only)', async () => {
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
    // Only DTO-whitelisted keys are posted (appointed_date → appointment_date).
    // category/house_name/responsibilities are now whitelisted + forwarded; the
    // non-whitelisted academic_year_id/is_active must NOT be (forbidNonWhitelisted).
    expect(mockPost).toHaveBeenCalledWith('/institution/secondary/prefect-board', {
      student_id: 's1',
      position: 'Head Prefect',
      appointment_date: '2026-01-15',
      category: 'school',
      house_name: undefined,
      responsibilities: undefined,
    });
    expect(result.id).toBe('pb2');
  });

  it('removePrefectBoardMember calls DELETE', async () => {
    mockDelete.mockResolvedValue({});
    await removePrefectBoardMember('pb1');
    expect(mockDelete).toHaveBeenCalledWith('/institution/secondary/prefect-board/pb1');
  });

  it('fetchPrefectDutyRoster calls GET on the prefect-duty-roster route', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'pd1', duty_type: 'Gate' }] });
    const result = await fetchPrefectDutyRoster('t1', { startDate: '2026-04-01', endDate: '2026-04-30' });
    expect(mockGet).toHaveBeenCalledWith('/institution/secondary/prefect-duty-roster', { params: { startDate: '2026-04-01', endDate: '2026-04-30' } });
    expect(result[0].duty_type).toBe('Gate');
  });

  it('fetchPrefectDutyRoster without filters', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchPrefectDutyRoster('t1');
    expect(mockGet).toHaveBeenCalledWith('/institution/secondary/prefect-duty-roster', { params: undefined });
  });

  it('createPrefectDutyAssignment maps onto AssignPrefectDutyDto', async () => {
    const input = {
      prefect_id: 'pb1',
      duty_date: '2026-04-10',
      duty_type: 'Assembly',
      time_slot: 'Morning',
      notes: 'Main gate',
      is_completed: false,
    };
    mockPost.mockResolvedValue({ data: { id: 'pd2', ...input } });
    const result = await createPrefectDutyAssignment('t1', input);
    expect(mockPost).toHaveBeenCalledWith('/institution/secondary/prefect-duty-roster', {
      prefect_id: 'pb1',
      duty: 'Assembly',
      duty_date: '2026-04-10',
      shift: 'Morning',
      notes: 'Main gate',
    });
    expect(result.id).toBe('pd2');
  });
});
