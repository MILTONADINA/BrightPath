/**
 * Tests for university.ts API service layer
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
  fetchVCStats,
  fetchFaculties,
  fetchVCAnnouncements,
  getFacultyById,
  createFaculty,
  updateFaculty,
  deleteFaculty,
  fetchPotentialDeans,
  fetchDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  fetchFacultiesSimple,
  fetchDeanStats,
  fetchDeanDepartments,
  fetchDeanCourseSections,
  fetchLecturerStats,
  fetchLecturerCourses,
  fetchRegistrarStats,
  fetchRecentStudents,
  fetchTranscriptRequests,
  fetchDVCStats,
  fetchResearchProjects,
  fetchThesisSubmissions,
  fetchDVCPending,
  fetchDeptChairStats,
  fetchDeptCourses,
  fetchDeptStaff,
  assignInstructorToSection,
  createCourseSection,
} from '@/lib/api/university';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);
const mockPatch = vi.mocked(backendApi.patch);
const mockDelete = vi.mocked(backendApi.delete);

describe('University API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // VC DASHBOARD
  // ============================================================================

  describe('fetchVCStats', () => {
    it('returns VC dashboard statistics', async () => {
      const stats = { students: 5000, staff: 300, faculties: 6, departments: 20, programs: 45, courses: 120 };
      mockGet.mockResolvedValue({ data: stats });
      const result = await fetchVCStats('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/university/vc/stats');
      expect(result.students).toBe(5000);
      expect(result.faculties).toBe(6);
    });
  });

  describe('fetchFaculties', () => {
    it('returns list of faculties', async () => {
      const faculties = [
        { id: 'f1', name: 'Faculty of Science', code: 'SCI', is_active: true },
        { id: 'f2', name: 'Faculty of Arts', code: 'ART', is_active: true },
      ];
      mockGet.mockResolvedValue({
        data: { items: faculties, pageInfo: { hasMore: false, nextCursor: null, total: 2 } },
      });
      const result = await fetchFaculties('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/university/structure/faculties', { params: { limit: 100 } });
      expect(result).toHaveLength(2);
      expect(result.map(({ code }) => code)).toEqual(['ART', 'SCI']);
    });

    it('loads the 101st faculty instead of treating the first page as complete', async () => {
      const first = Array.from({ length: 100 }, (_, index) => ({
        id: `faculty-${index + 1}`,
        name: `Faculty ${String(index + 1).padStart(3, '0')}`,
        code: `F${index + 1}`,
        is_active: true,
      }));
      mockGet
        .mockResolvedValueOnce({
          data: { items: first, pageInfo: { hasMore: true, nextCursor: 'faculty-100', total: 101 } },
        })
        .mockResolvedValueOnce({
          data: { items: [{ id: 'faculty-101-tagged', name: 'Faculty 101', code: 'F101', is_active: true }], pageInfo: { hasMore: false, nextCursor: null, total: 101 } },
        });

      const result = await fetchFaculties('tenant-1');

      expect(result).toHaveLength(101);
      expect(result.some(({ id }) => id === 'faculty-101-tagged')).toBe(true);
      expect(mockGet).toHaveBeenNthCalledWith(2, '/university/structure/faculties', {
        params: { limit: 100, cursor: 'faculty-100' },
      });
    });
  });

  describe('fetchVCAnnouncements', () => {
    it('returns announcements for VC', async () => {
      const announcements = [{ id: 'a1', title: 'New Policy Update', created_at: '2026-04-01' }];
      mockGet.mockResolvedValue({ data: announcements });
      const result = await fetchVCAnnouncements('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/university/vc/announcements');
      expect(result[0].title).toBe('New Policy Update');
    });
  });

  // ============================================================================
  // FACULTY CRUD
  // ============================================================================

  describe('getFacultyById', () => {
    it('returns a faculty by ID', async () => {
      const faculty = { id: 'f1', name: 'Faculty of Science', code: 'SCI', is_active: true };
      mockGet.mockResolvedValue({ data: faculty });
      const result = await getFacultyById('f1');
      expect(mockGet).toHaveBeenCalledWith('/university/faculties/f1');
      expect(result.name).toBe('Faculty of Science');
    });
  });

  describe('createFaculty', () => {
    it('creates a new faculty', async () => {
      const payload = { organization_id: 'org-1', faculty_name: 'Faculty of Engineering', faculty_code: 'ENG' };
      const created = { id: 'f3', name: 'Faculty of Engineering', code: 'ENG', is_active: true };
      mockPost.mockResolvedValue({ data: created });
      const result = await createFaculty(payload);
      expect(mockPost).toHaveBeenCalledWith('/university/faculties', payload);
      expect(result.code).toBe('ENG');
    });
  });

  describe('updateFaculty', () => {
    it('updates faculty details', async () => {
      const payload = { dean_id: 'staff-1' };
      mockPatch.mockResolvedValue({ data: { id: 'f1', dean_id: 'staff-1', is_active: true, name: 'Sci', code: 'SCI' } });
      const result = await updateFaculty('f1', payload);
      expect(mockPatch).toHaveBeenCalledWith('/university/faculties/f1', payload);
      expect(result.dean_id).toBe('staff-1');
    });
  });

  describe('deleteFaculty', () => {
    it('deletes a faculty', async () => {
      mockDelete.mockResolvedValue({ data: { success: true, message: 'Deleted' } });
      const result = await deleteFaculty('f1');
      expect(mockDelete).toHaveBeenCalledWith('/university/faculties/f1');
      expect(result.success).toBe(true);
    });
  });

  describe('fetchPotentialDeans', () => {
    it('returns potential dean candidates', async () => {
      const deans = [{ id: 'd1', first_name: 'Prof', last_name: 'Smith' }];
      mockGet.mockResolvedValue({ data: deans });
      const result = await fetchPotentialDeans();
      expect(mockGet).toHaveBeenCalledWith('/university/potential-deans');
      expect(result[0].last_name).toBe('Smith');
    });
  });

  // ============================================================================
  // DEPARTMENT CRUD
  // ============================================================================

  describe('fetchDepartments', () => {
    it('returns all departments', async () => {
      const depts = [{ id: 'd1', name: 'Computer Science', code: 'CS', faculty_id: 'f1', is_active: true }];
      mockGet.mockResolvedValue({
        data: { items: depts, pageInfo: { hasMore: false, nextCursor: null, total: 1 } },
      });
      const result = await fetchDepartments();
      expect(mockGet).toHaveBeenCalledWith('/university/structure/departments', { params: { limit: 100 } });
      expect(result[0].code).toBe('CS');
    });

    it('loads the 101st department instead of silently truncating', async () => {
      const first = Array.from({ length: 100 }, (_, index) => ({
        id: `department-${index + 1}`,
        name: `Department ${String(index + 1).padStart(3, '0')}`,
        code: `D${index + 1}`,
        faculty_id: 'faculty-1',
        is_active: true,
      }));
      mockGet
        .mockResolvedValueOnce({
          data: { items: first, pageInfo: { hasMore: true, nextCursor: 'department-100', total: 101 } },
        })
        .mockResolvedValueOnce({
          data: { items: [{ id: 'department-101-tagged', name: 'Department 101', code: 'D101', faculty_id: 'faculty-1', is_active: true }], pageInfo: { hasMore: false, nextCursor: null, total: 101 } },
        });

      const result = await fetchDepartments();

      expect(result).toHaveLength(101);
      expect(result.some(({ id }) => id === 'department-101-tagged')).toBe(true);
    });
  });

  describe('getDepartmentById', () => {
    it('returns a department by ID', async () => {
      mockGet.mockResolvedValue({ data: { id: 'd1', name: 'CS', code: 'CS', faculty_id: 'f1', is_active: true } });
      const result = await getDepartmentById('d1');
      expect(mockGet).toHaveBeenCalledWith('/university/departments/d1');
      expect(result.name).toBe('CS');
    });
  });

  describe('createDepartment', () => {
    it('creates a new department', async () => {
      const payload = { name: 'Mathematics', code: 'MATH', faculty_id: 'f1' };
      const created = { id: 'd2', ...payload, is_active: true };
      mockPost.mockResolvedValue({ data: created });
      const result = await createDepartment(payload);
      expect(mockPost).toHaveBeenCalledWith('/university/departments', payload);
      expect(result.code).toBe('MATH');
    });
  });

  describe('updateDepartment', () => {
    it('updates department details', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'd1', name: 'CS Updated', code: 'CS', faculty_id: 'f1', is_active: false } });
      const result = await updateDepartment('d1', { is_active: false });
      expect(mockPatch).toHaveBeenCalledWith('/university/departments/d1', { is_active: false });
      expect(result.is_active).toBe(false);
    });
  });

  describe('deleteDepartment', () => {
    it('deletes a department', async () => {
      mockDelete.mockResolvedValue({ data: { success: true, message: 'Deleted' } });
      const result = await deleteDepartment('d1');
      expect(mockDelete).toHaveBeenCalledWith('/university/departments/d1');
      expect(result.success).toBe(true);
    });
  });

  describe('fetchFacultiesSimple', () => {
    it('returns simplified faculty list', async () => {
      mockGet.mockResolvedValue({
        data: {
          items: [
            { id: 'f1', name: 'Science', code: 'SCI', is_active: true },
            { id: 'f2', name: 'Arts', code: 'ART', is_active: true },
          ],
          pageInfo: { hasMore: false, nextCursor: null, total: 2 },
        },
      });
      const result = await fetchFacultiesSimple();
      expect(mockGet).toHaveBeenCalledWith('/university/structure/faculties', { params: { limit: 100 } });
      expect(result).toHaveLength(2);
    });
  });

  // ============================================================================
  // DEAN DASHBOARD
  // ============================================================================

  describe('fetchDeanStats', () => {
    it('returns dean statistics', async () => {
      const stats = { departments: 4, lecturers: 60, students: 800, courses: 30 };
      mockGet.mockResolvedValue({ data: stats });
      const result = await fetchDeanStats('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/university/dean/stats');
      expect(result.departments).toBe(4);
    });
  });

  describe('fetchDeanDepartments', () => {
    it('returns departments under dean', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'd1', name: 'CS', code: 'CS', faculty_id: 'f1', is_active: true }] });
      const result = await fetchDeanDepartments('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/university/dean/departments');
      expect(result[0].name).toBe('CS');
    });
  });

  describe('fetchDeanCourseSections', () => {
    it('returns course sections under dean', async () => {
      mockGet.mockResolvedValue({
        data: { items: [{ id: 'cs1', section_number: '001' }], total: 1, period: null },
      });
      const result = await fetchDeanCourseSections('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/university/dean/sections');
      expect(result.items[0].section_number).toBe('001');
      expect(result.total).toBe(1);
    });
  });

  // ============================================================================
  // LECTURER DASHBOARD
  // ============================================================================

  describe('fetchLecturerStats', () => {
    it('returns lecturer statistics', async () => {
      const stats = { myCourses: 3, totalStudents: 120, pendingGrades: 15, upcomingClasses: 2 };
      mockGet.mockResolvedValue({ data: stats });
      const result = await fetchLecturerStats('tenant-1', 'user-1');
      expect(mockGet).toHaveBeenCalledWith('/university/lecturer/stats');
      expect(result.myCourses).toBe(3);
    });
  });

  describe('fetchLecturerCourses', () => {
    it('returns courses assigned to lecturer', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'cs1', section_number: '001', status: 'active' }] });
      const result = await fetchLecturerCourses('tenant-1', 'user-1');
      expect(mockGet).toHaveBeenCalledWith('/university/lecturer/courses');
      expect(result[0].status).toBe('active');
    });
  });

  // ============================================================================
  // REGISTRAR DASHBOARD
  // ============================================================================

  describe('fetchRegistrarStats', () => {
    it('returns registrar statistics', async () => {
      const stats = { totalStudents: 3000, activeEnrollments: 2800, pendingApplications: 50, transcriptRequests: 10 };
      mockGet.mockResolvedValue({ data: stats });
      const result = await fetchRegistrarStats('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/university/registrar/stats');
      expect(result.transcriptRequests).toBe(10);
    });
  });

  describe('fetchRecentStudents', () => {
    it('returns recent student enrollments', async () => {
      const students = [{ id: 'stu1', first_name: 'Alice', last_name: 'Wanjiku', status: 'active', created_at: '' }];
      mockGet.mockResolvedValue({ data: students });
      const result = await fetchRecentStudents('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/university/registrar/students');
      expect(result[0].first_name).toBe('Alice');
    });
  });

  describe('fetchTranscriptRequests', () => {
    it('returns transcript requests', async () => {
      const requests = [{ id: 'tr1', status: 'pending', created_at: '' }];
      mockGet.mockResolvedValue({ data: requests });
      const result = await fetchTranscriptRequests('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/university/registrar/transcripts');
      expect(result[0].status).toBe('pending');
    });
  });

  // ============================================================================
  // DVC DASHBOARD
  // ============================================================================

  describe('fetchDVCStats', () => {
    it('returns DVC statistics', async () => {
      const stats = { faculties: 6, departments: 20, researchProjects: 15, thesisSubmissions: 8 };
      mockGet.mockResolvedValue({ data: stats });
      const result = await fetchDVCStats('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/university/dvc/stats');
      expect(result.researchProjects).toBe(15);
    });
  });

  describe('fetchResearchProjects', () => {
    it('returns active research projects', async () => {
      const projects = [{ id: 'rp1', title: 'AI in Education', status: 'active' }];
      mockGet.mockResolvedValue({ data: projects });
      const result = await fetchResearchProjects('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/university/research');
      expect(result[0].title).toBe('AI in Education');
    });
  });

  describe('fetchThesisSubmissions', () => {
    it('returns thesis submissions', async () => {
      const theses = [{ id: 'ts1', title: 'Machine Learning Applications', status: 'submitted' }];
      mockGet.mockResolvedValue({ data: { items: theses, next_cursor: null } });
      const result = await fetchThesisSubmissions('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/university/dvc/thesis');
      expect(result.items[0].status).toBe('submitted');
    });
  });

  describe('fetchDVCPending', () => {
    it('preserves the page envelope for approvals beyond page one', async () => {
      mockGet.mockResolvedValue({ data: { items: [{ id: 'r51', title: 'Page three', status: 'pending' }], meta: { page: 3, limit: 25, total: 51, hasMore: false } } });
      const result = await fetchDVCPending('research', 3);
      expect(mockGet).toHaveBeenCalledWith('/university/dvc/pending/research', { params: { page: 3, limit: 25 } });
      expect(result.items[0].id).toBe('r51');
      expect(result.meta.total).toBe(51);
    });
  });

  // ============================================================================
  // DEPARTMENT CHAIR DASHBOARD
  // ============================================================================

  describe('fetchDeptChairStats', () => {
    it('returns department chair statistics', async () => {
      const stats = { courses: 12, sections: 20, staff: 15, students: 400 };
      mockGet.mockResolvedValue({ data: stats });
      const result = await fetchDeptChairStats('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/university/chair/stats');
      expect(result.students).toBe(400);
    });
  });

  describe('fetchDeptCourses', () => {
    it('returns courses in department', async () => {
      mockGet.mockResolvedValue({ data: { items: [{ id: 'co1', name: 'Data Structures', is_active: true }], pageInfo: { hasMore: false, nextCursor: null, total: 1 } } });
      const result = await fetchDeptCourses('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/university/chair/courses/page', { params: { limit: 100 } });
      expect(result[0].name).toBe('Data Structures');
    });
  });

  describe('fetchDeptStaff', () => {
    it('returns staff in department', async () => {
      mockGet.mockResolvedValue({ data: { items: [{ id: 'sf1', user_id: 'u1' }], pageInfo: { hasMore: false, nextCursor: null, total: 1 } } });
      const result = await fetchDeptStaff('tenant-1');
      expect(mockGet).toHaveBeenCalledWith('/university/chair/staff/page', { params: { limit: 100 } });
      expect(result[0].user_id).toBe('u1');
    });

    it('loads staff beyond the first 100 rows', async () => {
      const first = Array.from({ length: 100 }, (_, index) => ({ id: `staff-${index + 1}` }));
      mockGet
        .mockResolvedValueOnce({ data: { items: first, pageInfo: { hasMore: true, nextCursor: 'staff-100', total: 101 } } })
        .mockResolvedValueOnce({ data: { items: [{ id: 'staff-101-tagged' }], pageInfo: { hasMore: false, nextCursor: null, total: 101 } } });

      const result = await fetchDeptStaff('tenant-1');

      expect(result).toHaveLength(101);
      expect(result[100]?.id).toBe('staff-101-tagged');
    });
  });

  describe('assignInstructorToSection', () => {
    it('assigns instructor to a section', async () => {
      mockPatch.mockResolvedValue({ data: undefined });
      await assignInstructorToSection('sec-1', 'inst-1');
      expect(mockPatch).toHaveBeenCalledWith('/university/chair/sections/sec-1', {
        instructor_id: 'inst-1',
      });
    });
  });

  describe('createCourseSection', () => {
    it('creates a new course section', async () => {
      const params = {
        courseId: 'co1',
        sectionNumber: '002',
        semester: 'Semester 1',
        academicYearId: 'ay-1',
        maxEnrollment: 40,
      };
      mockPost.mockResolvedValue({ data: undefined });
      await createCourseSection(params);
      expect(mockPost).toHaveBeenCalledWith('/university/chair/sections', params);
    });
  });

  // ============================================================================
  // Error propagation
  // ============================================================================

  describe('error propagation', () => {
    it('propagates API errors', async () => {
      mockGet.mockRejectedValue(new Error('Unauthorized'));
      await expect(fetchVCStats('t1')).rejects.toThrow('Unauthorized');
    });
  });
});
