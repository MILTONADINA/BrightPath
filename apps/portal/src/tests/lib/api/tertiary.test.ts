/**
 * Tests for tertiary.ts API service layer
 *
 * Mocks backendApi and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  createProgram,
  fetchPrograms,
  createCourse,
  fetchCourses,
  createCourseOffering,
  fetchCourseOfferings,
  enrollStudentInProgram,
  registerStudentForCourse,
  fetchStudentCourseRegistrations,
  updateCourseGrade,
  generateTranscript,
} from '@/lib/api/tertiary';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);
const mockPatch = vi.mocked(backendApi.patch);

describe('Tertiary API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // PROGRAMS
  // ============================================================================

  describe('fetchPrograms', () => {
    it('fetches all active programs from the routed /academic/programs', async () => {
      // R63: the `programs` route lives ONLY under @Controller('academic');
      // /university/programs 404s and hard-errored the live ProgramCatalog page.
      const programs = [
        {
          id: 'p1',
          program_name: 'BSc Computer Science',
          program_code: 'BSCS',
          program_type: 'bachelors',
          credit_hours_required: 120,
          is_active: true,
        },
      ];
      mockGet.mockResolvedValue({ data: programs });
      const result = await fetchPrograms();
      expect(mockGet).toHaveBeenCalledWith('/academic/programs', {
        params: { organizationId: undefined, isActive: 'true' },
      });
      expect(result[0].program_name).toBe('BSc Computer Science');
      // display aliases the ProgramCatalog/CourseOfferings pages read
      expect(result[0].name).toBe('BSc Computer Science');
      expect(result[0].code).toBe('BSCS');
      expect(result[0].level).toBe('bachelors');
      expect(result[0].total_credits).toBe(120);
    });

    it('returns [] when the backend payload is not an array', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await fetchPrograms();
      expect(result).toEqual([]);
    });

    it('passes organizationId and isActive filter', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchPrograms('org-1', false);
      expect(mockGet).toHaveBeenCalledWith('/academic/programs', {
        params: { organizationId: 'org-1', isActive: 'false' },
      });
    });
  });

  describe('createProgram', () => {
    it('creates a new program via the routed /academic/programs', async () => {
      const input = {
        organization_id: 'org-1',
        program_code: 'BSCS',
        program_name: 'BSc Computer Science',
        program_type: 'bachelors' as const,
        duration_years: 4,
        is_active: true,
      };
      const created = { id: 'p1', tenant_id: 't1', created_at: '', updated_at: '', ...input };
      mockPost.mockResolvedValue({ data: created });
      const result = await createProgram(input);
      expect(mockPost).toHaveBeenCalledWith('/academic/programs', input);
      expect(result.id).toBe('p1');
    });
  });

  // ============================================================================
  // COURSES
  // ============================================================================

  describe('fetchCourses', () => {
    it('fetches all courses without level filter from the routed /academic/courses', async () => {
      // R63: `courses` route lives ONLY under @Controller('academic').
      mockGet.mockResolvedValue({ data: [{ id: 'co1', course_name: 'Calculus I' }] });
      const result = await fetchCourses();
      expect(mockGet).toHaveBeenCalledWith('/academic/courses', { params: undefined });
      expect(result[0].course_name).toBe('Calculus I');
    });

    it('fetches courses filtered by level', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchCourses(1);
      expect(mockGet).toHaveBeenCalledWith('/academic/courses', { params: { level: '1' } });
    });
  });

  describe('createCourse', () => {
    it('creates a new course via the routed /academic/courses', async () => {
      const input = {
        course_code: 'CALC101',
        course_name: 'Calculus I',
        credit_hours: 3,
        theory_hours: 2,
        practical_hours: 1,
        level: 1,
        is_elective: false,
        is_active: true,
      };
      const created = { id: 'co1', tenant_id: 't1', created_at: '', updated_at: '', ...input };
      mockPost.mockResolvedValue({ data: created });
      const result = await createCourse(input);
      expect(mockPost).toHaveBeenCalledWith('/academic/courses', input);
      expect(result.course_code).toBe('CALC101');
    });
  });

  // ============================================================================
  // COURSE OFFERINGS
  // ============================================================================

  describe('fetchCourseOfferings', () => {
    it('fetches offerings filtered by academic year and semester', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'off1' }] });
      await fetchCourseOfferings('ay-1', 1);
      expect(mockGet).toHaveBeenCalledWith('/university/course-offerings', {
        params: { academicYearId: 'ay-1', semester: '1' },
      });
    });

    it('fetches offerings without filters', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchCourseOfferings();
      expect(mockGet).toHaveBeenCalledWith('/university/course-offerings', {
        params: { academicYearId: undefined, semester: undefined },
      });
    });
  });

  describe('createCourseOffering', () => {
    it('creates a new course offering', async () => {
      const input = {
        course_id: 'co1',
        academic_year_id: 'ay-1',
        semester: 1,
        is_active: true,
      };
      const created = { id: 'off1', tenant_id: 't1', current_enrollment: 0, created_at: '', updated_at: '', ...input };
      mockPost.mockResolvedValue({ data: created });
      const result = await createCourseOffering(input);
      expect(mockPost).toHaveBeenCalledWith('/university/course-offerings', input);
      expect(result.id).toBe('off1');
    });
  });

  // ============================================================================
  // ENROLLMENTS
  // ============================================================================

  describe('enrollStudentInProgram', () => {
    it('enrolls a student in a program', async () => {
      const input = {
        student_id: 'stu-1',
        program_id: 'p1',
        admission_year: 2024,
        expected_completion_year: 2028,
        registration_number: 'REG2024001',
        current_year_level: 1,
        current_semester: 1,
        status: 'active' as const,
        total_credits_earned: 0,
      };
      const created = { id: 'enr-1', tenant_id: 't1', created_at: '', updated_at: '', cumulative_gpa: null, ...input };
      mockPost.mockResolvedValue({ data: created });
      const result = await enrollStudentInProgram(input);
      expect(mockPost).toHaveBeenCalledWith('/university/enrollments', input);
      expect(result.registration_number).toBe('REG2024001');
    });
  });

  // ============================================================================
  // COURSE REGISTRATIONS
  // ============================================================================

  describe('registerStudentForCourse', () => {
    it('registers a student for a course offering', async () => {
      const reg = { id: 'r1', student_id: 'stu-1', course_offering_id: 'off-1', enrollment_id: 'enr-1', status: 'registered' as const };
      mockPost.mockResolvedValue({ data: reg });
      const result = await registerStudentForCourse('stu-1', 'off-1', 'enr-1');
      expect(mockPost).toHaveBeenCalledWith('/university/course-registrations', {
        studentId: 'stu-1',
        courseOfferingId: 'off-1',
        enrollmentId: 'enr-1',
      });
      expect(result.id).toBe('r1');
    });
  });

  describe('fetchStudentCourseRegistrations', () => {
    it('fetches registrations for student with optional enrollment filter', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'r1' }] });
      await fetchStudentCourseRegistrations('stu-1', 'enr-1');
      expect(mockGet).toHaveBeenCalledWith('/university/course-registrations', {
        params: { studentId: 'stu-1', enrollmentId: 'enr-1' },
      });
    });

    it('fetches registrations without enrollment filter', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchStudentCourseRegistrations('stu-1');
      expect(mockGet).toHaveBeenCalledWith('/university/course-registrations', {
        params: { studentId: 'stu-1', enrollmentId: undefined },
      });
    });
  });

  // ============================================================================
  // GRADES
  // ============================================================================

  describe('updateCourseGrade', () => {
    it('updates grade for a course registration', async () => {
      const updated = { id: 'r1', grade: 'A', marks: 88, grade_points: 4.0 };
      mockPatch.mockResolvedValue({ data: updated });
      const result = await updateCourseGrade('r1', { marks: 88, grade: 'A', grade_points: 4.0 });
      expect(mockPatch).toHaveBeenCalledWith('/university/course-registrations/r1/grade', {
        marks: 88,
        grade: 'A',
        grade_points: 4.0,
      });
      expect(result.grade).toBe('A');
    });
  });

  // ============================================================================
  // TRANSCRIPTS
  // ============================================================================

  describe('generateTranscript', () => {
    it('generates transcript for an enrollment', async () => {
      const transcript = { courses: [], totalCredits: 120, gpa: 3.5 };
      mockGet.mockResolvedValue({ data: transcript });
      const result = await generateTranscript('enr-1');
      expect(mockGet).toHaveBeenCalledWith('/university/transcripts/enr-1');
      expect(result.gpa).toBe(3.5);
      expect(result.totalCredits).toBe(120);
    });
  });

  // ============================================================================
  // Error propagation
  // ============================================================================

  describe('error propagation', () => {
    it('propagates API errors', async () => {
      mockGet.mockRejectedValue(new Error('Unauthorized'));
      await expect(fetchPrograms()).rejects.toThrow('Unauthorized');
    });

    it('propagates post errors', async () => {
      mockPost.mockRejectedValue(new Error('Conflict'));
      await expect(registerStudentForCourse('stu-1', 'off-1', 'enr-1')).rejects.toThrow('Conflict');
    });
  });
});
