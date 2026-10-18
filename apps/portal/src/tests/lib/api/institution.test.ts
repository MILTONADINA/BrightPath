/**
 * Tests for institution.ts API service layer
 *
 * Mocks backendApi and tests each exported function for all institution types.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

import {
  // Pre-Primary
  fetchDevelopmentalMilestones,
  fetchChildMilestoneProgress,
  recordMilestoneProgress,
  fetchDailyActivityReports,
  createDailyActivityReport,
  recordFeedingLog,
  recordNapLog,
  fetchToiletTrainingLogs,
  recordToiletTrainingLog,
  // Primary
  fetchHomeworkAssignments,
  createHomeworkAssignment,
  fetchReadingLevels,
  recordReadingAssessment,
  fetchStudentPrefects,
  appointPrefect,
  fetchExamPrepModules,
  // Junior Secondary
  fetchSubjectPathways,
  fetchStudentPathwaySelection,
  selectPathway,
  fetchPracticalAssessments,
  createPracticalAssessment,
  fetchStudentClubs,
  fetchStudentClubPage,
  fetchClubMemberships,
  joinClub,
  createStudentClub,
  // Secondary
  fetchSubjectCombinations,
  fetchFormStreams,
  fetchUniversityApplications,
  createUniversityApplication,
  updateUniversityApplication,
  fetchCareerAssessments,
  createCareerAssessment,
  // Stats
  getPrePrimaryStats,
  getPrimaryStats,
  getSecondaryStats,
  getJuniorSecondaryStats,
  // Activity Assessments
  fetchActiveStudents,
  fetchActivityAssessments,
  createActivityAssessment,
  getActivityAssessmentStats,
} from '@/lib/api/institution';

describe('Institution API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ===== Pre-Primary / Kindergarten =====
  describe('Pre-Primary APIs', () => {
    it('fetchDevelopmentalMilestones returns milestones without domain filter', async () => {
      const milestones = [{ id: '1', name: 'Walk', domain: 'physical' }];
      mockGet.mockResolvedValue({ data: milestones });

      const result = await fetchDevelopmentalMilestones();
      expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/milestones', { params: undefined });
      expect(result).toEqual(milestones);
    });

    it('fetchDevelopmentalMilestones filters by domain', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchDevelopmentalMilestones('cognitive');
      expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/milestones', { params: { domain: 'cognitive' } });
    });

    it('fetchChildMilestoneProgress returns progress for student', async () => {
      const progress = [{ id: '1', status: 'achieved' }];
      mockGet.mockResolvedValue({ data: progress });

      const result = await fetchChildMilestoneProgress('student-1');
      expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/students/student-1/milestones');
      expect(result).toEqual(progress);
    });

    it('recordMilestoneProgress posts progress data', async () => {
      const input = { student_id: 's1', milestone_id: 'm1', status: 'emerging' as const };
      const response = { id: '1', ...input };
      mockPost.mockResolvedValue({ data: response });

      const result = await recordMilestoneProgress(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/pre-primary/milestones/progress', input);
      expect(result).toEqual(response);
    });

    it('fetchDailyActivityReports without params', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchDailyActivityReports();
      expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/activity-reports', { params: { studentId: undefined, date: undefined } });
    });

    it('fetchDailyActivityReports with studentId and date', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchDailyActivityReports('s1', '2026-01-01');
      expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/activity-reports', { params: { studentId: 's1', date: '2026-01-01' } });
    });

    it('createDailyActivityReport posts report data', async () => {
      const input = {
        student_id: 's1', report_date: '2026-01-01', mood: 'happy' as const,
        sent_to_parent: false, created_by: 'teacher1',
      };
      mockPost.mockResolvedValue({ data: { id: '1', ...input } });

      const result = await createDailyActivityReport(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/pre-primary/activity-reports', input);
      expect(result.id).toBe('1');
    });

    it('recordFeedingLog posts feeding data', async () => {
      const input = {
        student_id: 's1', log_date: '2026-01-01', meal_type: 'lunch' as const,
        amount_eaten: 'all' as const, recorded_by: 'teacher1',
      };
      mockPost.mockResolvedValue({ data: { id: '1', ...input } });

      const result = await recordFeedingLog(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/pre-primary/feeding-logs', input);
      expect(result.id).toBe('1');
    });

    it('recordNapLog posts nap data', async () => {
      const input = {
        student_id: 's1', log_date: '2026-01-01', start_time: '13:00',
        quality: 'peaceful' as const, recorded_by: 'teacher1',
      };
      mockPost.mockResolvedValue({ data: { id: '1', ...input } });

      const result = await recordNapLog(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/pre-primary/nap-logs', input);
      expect(result.id).toBe('1');
    });

    it('fetchToiletTrainingLogs fetches for student', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchToiletTrainingLogs('s1', '2026-01-01', '2026-01-31');
      expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/students/s1/toilet-logs', { params: { startDate: '2026-01-01', endDate: '2026-01-31' } });
    });

    it('recordToiletTrainingLog posts toilet training data', async () => {
      const input = {
        student_id: 's1', log_date: '2026-01-01', log_time: '2026-01-01T10:00:00.000Z',
        type: 'success',
        event_type: 'success' as const, initiated_by: 'child' as const,
      };
      mockPost.mockResolvedValue({ data: { id: '1', ...input } });

      const result = await recordToiletTrainingLog(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/pre-primary/toilet-logs', input);
      expect(result.id).toBe('1');
    });
  });

  // ===== Primary School =====
  describe('Primary School APIs', () => {
    it('fetchHomeworkAssignments without params', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchHomeworkAssignments();
      expect(mockGet).toHaveBeenCalledWith('/institution/primary/homework', { params: { classId: undefined, status: undefined } });
    });

    it('fetchHomeworkAssignments with classId and status', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchHomeworkAssignments('class-1', 'active');
      expect(mockGet).toHaveBeenCalledWith('/institution/primary/homework', { params: { classId: 'class-1', status: 'active' } });
    });

    it('createHomeworkAssignment posts assignment data', async () => {
      const input = {
        class_id: 'c1', subject_id: 's1', title: 'Math HW', assigned_date: '2026-01-01',
        due_date: '2026-01-07', status: 'active' as const, assigned_by: 'teacher1',
      };
      mockPost.mockResolvedValue({ data: { id: '1', ...input } });

      const result = await createHomeworkAssignment(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/primary/homework', input);
      expect(result.title).toBe('Math HW');
    });

    it('fetchReadingLevels without classId', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchReadingLevels();
      expect(mockGet).toHaveBeenCalledWith('/institution/primary/reading-levels', { params: undefined });
    });

    it('fetchReadingLevels with classId', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchReadingLevels('class-1');
      expect(mockGet).toHaveBeenCalledWith('/institution/primary/reading-levels', { params: { classId: 'class-1' } });
    });

    it('recordReadingAssessment posts reading data', async () => {
      const input = {
        student_id: 's1', assessment_date: '2026-01-01',
        reading_level: 'Grade 3', assessor_id: 'teacher1',
      };
      mockPost.mockResolvedValue({ data: { id: '1', ...input } });

      const result = await recordReadingAssessment(input);
      // assessor_id is server-derived and stripped before POST (whitelist).
      const { assessor_id: _assessor_id, ...body } = input;
      expect(mockPost).toHaveBeenCalledWith('/institution/primary/reading-levels', body);
      expect(result.reading_level).toBe('Grade 3');
    });

    it('fetchStudentPrefects degrades to empty (no backend route) and fires no request', async () => {
      // usePrefects calls fetchStudentPrefects(tenantId, academicYearId) with two args.
      const result = await fetchStudentPrefects('tenant-1', 'year-1');
      expect(result).toEqual([]);
      expect(mockGet).not.toHaveBeenCalled();
    });

    it('fetchStudentPrefects returns empty even with no args', async () => {
      const result = await fetchStudentPrefects();
      expect(result).toEqual([]);
      expect(mockGet).not.toHaveBeenCalled();
    });

    it('appointPrefect throws an honest not-implemented error (no backend route)', async () => {
      const input = {
        student_id: 's1', position: 'Head Prefect', academic_year_id: 'year-1',
        appointed_date: '2026-01-01', is_active: true, appointed_by: 'principal1',
      };
      await expect(appointPrefect(input)).rejects.toThrow(/not available yet/i);
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('fetchExamPrepModules fetches by exam type', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchExamPrepModules('KCPE');
      expect(mockGet).toHaveBeenCalledWith('/institution/primary/exam-prep', { params: { examType: 'KCPE' } });
    });
  });

  // ===== Junior Secondary =====
  describe('Junior Secondary APIs', () => {
    it('fetchSubjectPathways returns pathways', async () => {
      const pathways = [{ id: '1', name: 'STEM' }];
      mockGet.mockResolvedValue({
        data: pathways,
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
      });

      const result = await fetchSubjectPathways('tenant-1');
      expect(mockGet).toHaveBeenCalledWith(
        '/institution/jss/subject-pathways',
        { params: { page: 1, limit: 100 } },
      );
      expect(result).toEqual(pathways);
    });

    it('fetchStudentPathwaySelection returns selection for student', async () => {
      const selection = { id: '1', student_id: 's1', pathway_id: 'p1', status: 'approved' };
      mockGet.mockResolvedValue({ data: selection });

      const result = await fetchStudentPathwaySelection('s1');
      expect(mockGet).toHaveBeenCalledWith('/institution/junior-secondary/students/s1/pathway');
      expect(result).toEqual(selection);
    });

    it('selectPathway posts pathway selection', async () => {
      const input = {
        student_id: 's1', pathway_id: 'p1', academic_year_id: 'y1',
        selection_date: '2026-01-01', status: 'pending' as const,
      };
      mockPost.mockResolvedValue({ data: { id: '1', ...input } });

      const result = await selectPathway(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/junior-secondary/pathways/select', input);
      expect(result.status).toBe('pending');
    });

    it('fetchPracticalAssessments with params', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchPracticalAssessments('subj1', 'class1');
      expect(mockGet).toHaveBeenCalledWith('/institution/jss/practical-assessments', { params: { subjectId: 'subj1', classId: 'class1' } });
    });

    it('createPracticalAssessment posts assessment', async () => {
      const input = {
        subject_id: 's1', class_id: 'c1', title: 'Lab Test', assessment_date: '2026-01-01',
        max_score: 50, created_by: 'teacher1',
      };
      mockPost.mockResolvedValue({ data: { id: '1', ...input } });

      const result = await createPracticalAssessment(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/jss/practical-assessments', input);
      expect(result.max_score).toBe(50);
    });

    it('fetchStudentClubs without category', async () => {
      mockGet.mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 100, hasMore: false },
      });
      await fetchStudentClubs();
      expect(mockGet).toHaveBeenCalledWith('/institution/junior-secondary/clubs', {
        params: { page: 1, limit: 100 },
      });
    });

    it('fetchStudentClubs with category', async () => {
      mockGet.mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 100, hasMore: false },
      });
      await fetchStudentClubs('sports');
      expect(mockGet).toHaveBeenCalledWith('/institution/junior-secondary/clubs', {
        params: { category: 'sports', page: 1, limit: 100 },
      });
    });

    it('fetchStudentClubs materializes every authoritative page', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: Array.from({ length: 100 }, (_, index) => ({ id: `c${index}` })),
          meta: { total: 101, page: 1, limit: 100, hasMore: true },
        })
        .mockResolvedValueOnce({
          data: [{ id: 'c100' }],
          meta: { total: 101, page: 2, limit: 100, hasMore: false },
        });

      const clubs = await fetchStudentClubs();

      expect(clubs).toHaveLength(101);
      expect(mockGet).toHaveBeenNthCalledWith(2, '/institution/junior-secondary/clubs', {
        params: { page: 2, limit: 100 },
      });
    });

    it('fetchStudentClubPage preserves row-101 paging, server search, and aggregate totals', async () => {
      mockGet.mockResolvedValue({
        data: [{ id: 'c101', name: 'Robotics' }],
        meta: {
          total: 1, page: 2, limit: 100, hasMore: false,
          summary: { total: 137, byCategory: { tech: 37 } },
        },
      });

      const page = await fetchStudentClubPage({
        category: 'tech', search: ' robot ', page: 2, limit: 100,
      });

      expect(mockGet).toHaveBeenCalledWith('/institution/junior-secondary/clubs', {
        params: { category: 'tech', search: 'robot', page: 2, limit: 100 },
      });
      expect(page).toMatchObject({
        data: [{ id: 'c101' }],
        meta: { page: 2, summary: { total: 137 } },
      });
    });

    it('fetchClubMemberships with clubId', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchClubMemberships('club1');
      expect(mockGet).toHaveBeenCalledWith('/institution/junior-secondary/club-memberships', { params: { clubId: 'club1', studentId: undefined } });
    });

    it('joinClub posts membership data', async () => {
      const input = {
        club_id: 'club1', student_id: 's1', role: 'member' as const,
        joined_date: '2026-01-01', is_active: true,
      };
      mockPost.mockResolvedValue({ data: { id: '1', ...input } });

      const result = await joinClub(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/junior-secondary/clubs/join', input);
      expect(result.role).toBe('member');
    });

    it('createStudentClub posts club data', async () => {
      const input = {
        name: 'Chess Club', category: 'academic' as const,
      };
      mockPost.mockResolvedValue({ data: { id: '1', ...input } });

      const result = await createStudentClub(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/junior-secondary/clubs', input);
      expect(result.name).toBe('Chess Club');
    });
  });

  // ===== Secondary School =====
  describe('Secondary School APIs', () => {
    it('fetchSubjectCombinations without streamType', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchSubjectCombinations();
      expect(mockGet).toHaveBeenCalledWith('/institution/secondary/subject-combinations', { params: undefined });
    });

    it('fetchSubjectCombinations with tenantId + streamType (no off-by-one)', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchSubjectCombinations('tenant-1', 'science');
      expect(mockGet).toHaveBeenCalledWith('/institution/secondary/subject-combinations', { params: { streamType: 'science' } });
    });

    it('fetchFormStreams with params', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchFormStreams('year1', 3);
      expect(mockGet).toHaveBeenCalledWith('/institution/secondary/form-streams', { params: { academicYearId: 'year1', formLevel: 3 } });
    });

    it('fetchUniversityApplications without params', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchUniversityApplications();
      expect(mockGet).toHaveBeenCalledWith('/institution/secondary/university-applications', { params: { studentId: undefined, status: undefined } });
    });

    it('fetchUniversityApplications with studentId and status', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchUniversityApplications('s1', 'submitted');
      expect(mockGet).toHaveBeenCalledWith('/institution/secondary/university-applications', { params: { studentId: 's1', status: 'submitted' } });
    });

    it('createUniversityApplication posts application', async () => {
      const input = {
        student_id: 's1', university_name: 'UoN', country: 'KE',
        program_applied: 'CS', application_date: '2026-01-01',
        status: 'drafting' as const,
      };
      mockPost.mockResolvedValue({ data: { id: '1', ...input } });

      const result = await createUniversityApplication(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/secondary/university-applications', input);
      expect(result.university_name).toBe('UoN');
    });

    it('updateUniversityApplication patches application', async () => {
      const update = { status: 'submitted' as const };
      mockPatch.mockResolvedValue({ data: { id: '1', ...update } });

      const result = await updateUniversityApplication('1', update);
      expect(mockPatch).toHaveBeenCalledWith('/institution/secondary/university-applications/1', update);
      expect(result.status).toBe('submitted');
    });

    it('fetchCareerAssessments fetches for student', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchCareerAssessments('s1');
      expect(mockGet).toHaveBeenCalledWith('/institution/secondary/students/s1/career-assessments');
    });

    it('createCareerAssessment posts assessment', async () => {
      const input = {
        student_id: 's1', assessment_date: '2026-01-01',
        assessment_type: 'aptitude_test' as const, conducted_by: 'counselor1',
      };
      mockPost.mockResolvedValue({ data: { id: '1', ...input } });

      const result = await createCareerAssessment(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/secondary/career-assessments', input);
      expect(result.assessment_type).toBe('aptitude_test');
    });
  });

  // ===== Statistics =====
  describe('Statistics APIs', () => {
    it('getPrePrimaryStats returns stats', async () => {
      const stats = { totalMilestoneRecords: 120, todayReports: 8 };
      mockGet.mockResolvedValue({ data: stats });

      const result = await getPrePrimaryStats();
      expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/stats');
      expect(result).toEqual(stats);
    });

    it('getPrimaryStats returns stats', async () => {
      const stats = { activeHomework: 15, activePrefects: 8 };
      mockGet.mockResolvedValue({ data: stats });

      const result = await getPrimaryStats();
      expect(mockGet).toHaveBeenCalledWith('/institution/primary/stats');
      expect(result).toEqual(stats);
    });

    it('getSecondaryStats returns stats', async () => {
      const stats = { pendingApplications: 5, activeCombinations: 4 };
      mockGet.mockResolvedValue({ data: stats });

      const result = await getSecondaryStats();
      expect(mockGet).toHaveBeenCalledWith('/institution/secondary/stats');
      expect(result).toEqual(stats);
    });

    it('getJuniorSecondaryStats returns stats', async () => {
      const stats = { activePathways: 3, clubCount: 10 };
      mockGet.mockResolvedValue({ data: stats });

      const result = await getJuniorSecondaryStats();
      expect(mockGet).toHaveBeenCalledWith('/institution/junior-secondary/stats');
      expect(result).toEqual(stats);
    });
  });

  // ===== Activity Assessments =====
  describe('Activity Assessment APIs', () => {
    it('fetchActiveStudents hits the pre-primary active-students route with no params', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchActiveStudents();
      expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/active-students');
    });

    it('fetchActivityAssessments sends the child filter as snake_case student_id (backend reads @Query(student_id))', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchActivityAssessments('s1');
      expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/activity-assessments', { params: { student_id: 's1' } });
    });

    it('fetchActivityAssessments omits params entirely when no student is selected', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchActivityAssessments();
      expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/activity-assessments', { params: undefined });
    });

    it('createActivityAssessment posts assessment data', async () => {
      const input = {
        student_id: 's1', activity_type: 'art' as const,
        activity_name: 'Painting', assessment_date: '2026-01-01',
        assessed_by: 'teacher1',
      };
      mockPost.mockResolvedValue({ data: { id: '1', ...input } });

      const result = await createActivityAssessment(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/pre-primary/activity-assessments', input);
      expect(result.activity_name).toBe('Painting');
    });

    it('getActivityAssessmentStats reads the tenant-scoped server contract', async () => {
      const stats = { totalAssessments: 50, recentActivity: 21, todayActivities: 3, highEngagement: 20 };
      mockGet.mockResolvedValue({ data: stats });

      const result = await getActivityAssessmentStats();
      expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/activity-assessments/stats');
      expect(result.totalAssessments).toBe(50);
      expect(result.todayActivities).toBe(3);
      expect(result.highEngagement).toBe(20);
    });
  });

  // ===== Error Handling =====
  describe('Error handling', () => {
    it('propagates API errors from get requests', async () => {
      mockGet.mockRejectedValue(new Error('Network error'));
      await expect(fetchDevelopmentalMilestones()).rejects.toThrow('Network error');
    });

    it('propagates API errors from post requests', async () => {
      mockPost.mockRejectedValue(new Error('Server error'));
      await expect(recordMilestoneProgress({
        student_id: 's1', milestone_id: 'm1', status: 'emerging',
      })).rejects.toThrow('Server error');
    });

    it('propagates API errors from patch requests', async () => {
      mockPatch.mockRejectedValue(new Error('Forbidden'));
      await expect(updateUniversityApplication('1', { status: 'submitted' })).rejects.toThrow('Forbidden');
    });
  });
});
