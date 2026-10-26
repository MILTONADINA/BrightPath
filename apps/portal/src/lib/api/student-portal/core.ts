/**
 * Student Portal Service - Core & Academic
 *
 * Student profile, grades, invoices, timetable, and course materials.
 */

import { backendApi } from '../backendApi';
import { fetchAllMaterialPages } from '../lms/material-pages';
import { fetchAllStudentGradeRows, fetchStudentGradePage } from '../grades/student-grade-pages';
import { prodConsole } from "@/lib/production-logger";
import { fetchAllStudentInvoiceRows } from '../financial/student-invoice-pages';
import type { StudentInvoice, StudentPayment } from './student-rows';
import { toExactMoneyString } from '@/lib/exact-money';
export type { StudentInvoice, StudentPayment } from './student-rows';

// ============= INTERFACES =============

export interface StudentProfileData {
  id: string;
  admission_number: string;
  student_enrollments: {
    id: string;
    class_section_id: string;
    class_sections: {
      id: string;
      name: string;
      grade_levels: {
        name: string;
      };
    };
  }[];
}

export interface StudentGrade {
  id: string;
  // Raw grades row: marks_obtained/percentage are Prisma Decimals (string on the wire).
  marks_obtained: number | string | null;
  max_marks: number | null;
  percentage?: number | string | null;
  letter_grade?: string | null;
  subjects: {
    id: string;
    name: string;
    code: string;
  } | null;
  assessments: {
    id: string;
    name: string;
    max_marks?: number;
    date?: string | null;
  } | null;
}

export interface DetailedGrade {
  id: string;
  marks_obtained: number;
  letter_grade: string | null; // grades.letter_grade (nullable); no `grade` column exists
  remarks: string | null;
  created_at: string;
  subjects: {
    id: string;
    name: string;
    code: string;
  };
  assessments: {
    id: string;
    name: string;
    type: string;
    max_marks: number;
    due_date: string;
    is_published: boolean;
    term_id: string;
    terms: {
      id: string;
      name: string;
    };
  };
}

export interface CourseMaterial {
  id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  /** INV-STORAGE-006: a stored file exists (download it by material id). */
  has_file?: boolean;
  /** A hyperlink material (content, never uploaded evidence). */
  external_url?: string;
  description?: string;
  created_at: string;
  course?: {
    id: string;
    name: string;
    code: string;
  } | null;
  profiles?: {
    full_name: string;
  } | null;
}

export interface LibraryTransaction {
  id: string;
  book_id: string;
  student_id: string;
  issue_date: string;
  due_date: string;
  return_date?: string | null;
  status: string;
  fine_amount?: string | null;
  book?: unknown;
}

export type AttendanceStatus = "present" | "absent" | "late" | "excused" | "holiday";

// Shape returned by GET /attendance/student/:studentId/records — the backend
// projects only { status, date } from attendance_entries; no id/check-in/notes.
export interface AttendanceRecord {
  date: string;
  status: AttendanceStatus;
}

// ============= BACKEND-FIRST SERVICE =============

export const studentPortalService = {
  /**
   * Get student profile by user ID
   */
  async getStudentProfile(userId: string): Promise<StudentProfileData | null> {
    const { data } = await backendApi.get<StudentProfileData | null>(
      `/students/by-profile/${userId}/with-enrollments`
    );
    return data;
  },

  /**
   * Get courses count for a student
   */
  async getCoursesCount(studentId: string, _tenantId: string): Promise<number> {
    // R62-05: backend route is `:id/courses-count` (hyphen); old `/courses/count` 404'd.
    const { data } = await backendApi.get<{ count: number }>(
      `/students/${studentId}/courses-count`
    );
    return data.count;
  },

  /**
   * Get recent grades for a student
   */
  async getRecentGrades(studentId: string): Promise<StudentGrade[]> {
    return fetchStudentGradePage<StudentGrade>(studentId, 5);
  },

  /**
   * Get detailed grades for a student, optionally filtered by term
   */
  async getStudentGrades(studentId: string, termId?: string): Promise<DetailedGrade[]> {
    return fetchAllStudentGradeRows<DetailedGrade>(
      studentId,
      termId && termId !== "all" ? { termId } : {}
    );
  },

  /**
   * Get student invoices
   */
  async getStudentInvoices(studentId: string, _tenantId: string): Promise<StudentInvoice[]> {
    // Raw backend column is `amount_paid` (Decimal→string); preserve it exactly.
    type RawRow = Omit<StudentInvoice, 'paid_amount' | 'total_amount'> & { amount_paid?: string | null; total_amount?: string | null };
    const rows = await fetchAllStudentInvoiceRows<RawRow>(studentId);
    return rows.map(({ amount_paid, ...row }) => ({
      ...row,
      total_amount: toExactMoneyString(row.total_amount ?? '0', 'invoice total'),
      paid_amount: toExactMoneyString(amount_paid ?? '0', 'invoice paid amount'),
    }));
  },

  /**
   * Get terms for a tenant
   */
  async getTerms(_tenantId: string): Promise<{ id: string; name: string; is_current: boolean }[]> {
    const { data } = await backendApi.get<{ id: string; name: string; is_current: boolean }[]>(
      '/academic/terms'
    );
    return data;
  },

  async getStudentPayments(invoiceIds: string[], _tenantId: string): Promise<StudentPayment[]> {
    if (invoiceIds.length === 0) return [];
    const { data } = await backendApi.get<StudentPayment[]>(
      '/finance/payments/by-invoices',
      { params: { invoiceIds: invoiceIds.join(',') } }
    );
    return data;
  },

  // Fan out over the student-gated class schedule endpoint, then flatten.
  async getLegacyTimetableEntries(classIds: string[]): Promise<unknown[]> {
    if (classIds.length === 0) return [];
    const schedules = await Promise.all(
      classIds.map(async (classSectionId) => {
        const { data } = await backendApi.get<unknown[]>(
          `/timetables/class/${classSectionId}/schedule`
        );
        return data ?? [];
      })
    );
    return schedules.flat();
  },

  async getCourseMaterials(_subjectIds: string[], _tenantId: string): Promise<CourseMaterial[]> {
    type RawMaterial = {
      id: string;
      title: string;
      material_type: string;
      file_size_bytes?: number | null;
      has_file?: boolean;
      external_url?: string | null;
      description?: string | null;
      created_at: string;
      course_id?: string | null;
      courses?: { name: string; code: string } | null;
      profiles?: { full_name: string } | null;
    };
    const data = await fetchAllMaterialPages<RawMaterial>('/lms/materials/detailed');
    return data.map((material) => ({
      id: material.id,
      file_name: material.title,
      file_type: material.material_type,
      file_size: material.file_size_bytes ?? 0,
      has_file: material.has_file === true,
      external_url: material.external_url ?? undefined,
      description: material.description ?? undefined,
      created_at: material.created_at,
      course: material.course_id && material.courses
        ? { id: material.course_id, ...material.courses }
        : null,
      profiles: material.profiles,
    }));
  },

  async getSignedUrl(fileId: string): Promise<string | null> {
    try {
      const { data } = await backendApi.get<{ signedUrl?: string }>(`/files/${fileId}`);
      return data?.signedUrl ?? null;
    } catch (error) {
      prodConsole.error("Failed to get signed URL from backend:", error);
      return null;
    }
  },

  async getBorrowedBooks(studentId: string, _tenantId: string): Promise<LibraryTransaction[]> {
    // Raw rows are library_borrowings: borrowed_date/returned_date/borrower_id + Decimal
    // fine_amount (string); map to issue_date/return_date/student_id + coerce (mirrors invoices).
    type RawRow = Omit<LibraryTransaction, 'issue_date' | 'return_date' | 'student_id' | 'fine_amount'> & {
      borrowed_date: string; returned_date?: string | null; borrower_id: string; fine_amount?: string | null;
    };
    const { data } = await backendApi.get<RawRow[]>(`/library/borrowings/student/${studentId}`);
    return (data ?? []).map(({ borrowed_date, returned_date, borrower_id, fine_amount, ...row }) => ({
      ...row,
      issue_date: borrowed_date,
      return_date: returned_date ?? null,
      student_id: borrower_id,
      fine_amount: toExactMoneyString(fine_amount ?? '0', 'library fine amount'),
    }));
  },

  /**
   * Get book details by ID
   */
  async getBookDetails(bookId: string) {
    const { data } = await backendApi.get(`/library/books/${bookId}`);
    return data;
  },

  /**
   * Get attendance records for a student
   */
  async getAttendanceRecords(
    studentId: string,
    _tenantId: string,
    startDate: string,
    endDate: string
  ): Promise<AttendanceRecord[]> {
    const { data } = await backendApi.get<AttendanceRecord[]>(
      `/attendance/student/${studentId}/records`,
      { params: { fromDate: startDate, toDate: endDate } }
    );
    return data;
  },

  /**
   * Get student with enrollments
   */
  async getStudentWithEnrollments(profileId: string) {
    const { data } = await backendApi.get(`/students/by-profile/${profileId}/with-enrollments`);
    return data;
  },
};
