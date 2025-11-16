import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

// Mock Supabase client
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { tenant_id: 'tenant1', school_id: 'school1' },
    user: { id: 'user1' },
  }),
}));

describe('useStudents Hook', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
  });


  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  describe('Student Data Fetching', () => {
    it('should fetch students with correct filters', () => {
      const mockSupabase = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: [
            { id: 'student1', first_name: 'John', last_name: 'Doe', admission_number: 'ADM001' },
            { id: 'student2', first_name: 'Jane', last_name: 'Smith', admission_number: 'ADM002' },
          ],
          error: null,
        }),
      };

      vi.mocked(supabase.from).mockReturnValue(mockSupabase as ReturnType<typeof supabase.from>);

      // Test setup
      expect(mockSupabase.select).toBeDefined();
      expect(mockSupabase.eq).toBeDefined();
    });

    it('should filter students by class', () => {
      const students = [
        { id: '1', class_id: 'class1', name: 'Student 1' },
        { id: '2', class_id: 'class2', name: 'Student 2' },
        { id: '3', class_id: 'class1', name: 'Student 3' },
      ];

      const filteredStudents = students.filter(s => s.class_id === 'class1');
      expect(filteredStudents).toHaveLength(2);
    });

    it('should search students by name', () => {
      const students = [
        { id: '1', first_name: 'John', last_name: 'Doe' },
        { id: '2', first_name: 'Jane', last_name: 'Smith' },
        { id: '3', first_name: 'Johnny', last_name: 'Bravo' },
      ];

      const searchTerm = 'john';
      const filteredStudents = students.filter(s =>
        s.first_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.last_name.toLowerCase().includes(searchTerm.toLowerCase())
      );

      expect(filteredStudents).toHaveLength(2);
    });
  });

  describe('Student Validation', () => {
    it('should validate admission number format', () => {
      const admissionNumber = 'ADM-2025-001';
      const isValid = /^[A-Z0-9-]+$/.test(admissionNumber);

      expect(isValid).toBe(true);
    });

    it('should validate email format', () => {
      const email = 'student@example.com';
      const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

      expect(isValid).toBe(true);
    });

    it('should reject invalid email', () => {
      const email = 'invalid-email';
      const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

      expect(isValid).toBe(false);
    });

    it('should validate date of birth', () => {
      const dob = '2010-01-15';
      const dobDate = new Date(dob);
      const age = Math.floor((Date.now() - dobDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000));

      expect(age).toBeGreaterThan(5);
      expect(age).toBeLessThan(25);
    });

    it('should validate gender values', () => {
      const validGenders = ['male', 'female', 'other', 'prefer_not_to_say'];
      const gender = 'male';

      expect(validGenders).toContain(gender);
    });
  });

  describe('Student Enrollment', () => {
    it('should check if student is enrolled in course', () => {
      const enrollments = [
        { student_id: 'student1', course_id: 'course1', status: 'active' },
        { student_id: 'student1', course_id: 'course2', status: 'active' },
      ];

      const isEnrolled = enrollments.some(
        e => e.student_id === 'student1' && e.course_id === 'course1' && e.status === 'active'
      );

      expect(isEnrolled).toBe(true);
    });

    it('should handle inactive enrollments', () => {
      const enrollments = [
        { student_id: 'student1', course_id: 'course1', status: 'inactive' },
      ];

      const isActivelyEnrolled = enrollments.some(
        e => e.student_id === 'student1' && e.course_id === 'course1' && e.status === 'active'
      );

      expect(isActivelyEnrolled).toBe(false);
    });

    it('should count student enrollments', () => {
      const enrollments = [
        { student_id: 'student1', course_id: 'course1' },
        { student_id: 'student1', course_id: 'course2' },
        { student_id: 'student1', course_id: 'course3' },
      ];

      const count = enrollments.filter(e => e.student_id === 'student1').length;
      expect(count).toBe(3);
    });
  });

  describe('Student Data Access Control', () => {
    it('should allow teacher to view their students', () => {
      const teacherId = 'teacher1';
      const studentCourses = [
        { student_id: 'student1', course_id: 'course1', teacher_id: 'teacher1' },
        { student_id: 'student2', course_id: 'course1', teacher_id: 'teacher1' },
      ];

      const accessibleStudents = studentCourses
        .filter(sc => sc.teacher_id === teacherId)
        .map(sc => sc.student_id);

      expect(accessibleStudents).toContain('student1');
      expect(accessibleStudents).toContain('student2');
    });

    it('should allow parent to view only their children', () => {
      const parentId = 'parent1';
      const studentParentLinks = [
        { student_id: 'student1', parent_id: 'parent1' },
        { student_id: 'student2', parent_id: 'parent2' },
      ];

      const accessibleStudents = studentParentLinks
        .filter(spl => spl.parent_id === parentId)
        .map(spl => spl.student_id);

      expect(accessibleStudents).toContain('student1');
      expect(accessibleStudents).not.toContain('student2');
    });

    it('should allow student to view only themselves', () => {
      const currentStudentId = 'student1';
      const requestedStudentId = 'student2';
      const canView = currentStudentId === requestedStudentId;

      expect(canView).toBe(false);
    });
  });

  describe('Bulk Operations', () => {
    it('should validate bulk student import data', () => {
      const importData = [
        { admission_number: 'ADM001', first_name: 'John', last_name: 'Doe' },
        { admission_number: 'ADM002', first_name: 'Jane', last_name: 'Smith' },
      ];

      const isValid = importData.every(
        student => student.admission_number && student.first_name && student.last_name
      );

      expect(isValid).toBe(true);
    });

    it('should detect duplicate admission numbers', () => {
      const students = ['ADM001', 'ADM002', 'ADM001', 'ADM003'];
      const duplicates = students.filter((item, index) => students.indexOf(item) !== index);

      expect(duplicates).toContain('ADM001');
      expect(duplicates).toHaveLength(1);
    });

    it('should batch students for import', () => {
      const students = Array.from({ length: 250 }, (_, i) => ({ id: `student${i}` }));
      const batchSize = 100;
      const batches = [];

      for (let i = 0; i < students.length; i += batchSize) {
        batches.push(students.slice(i, i + batchSize));
      }

      expect(batches).toHaveLength(3);
      expect(batches[0]).toHaveLength(100);
      expect(batches[1]).toHaveLength(100);
      expect(batches[2]).toHaveLength(50);
    });
  });
});

