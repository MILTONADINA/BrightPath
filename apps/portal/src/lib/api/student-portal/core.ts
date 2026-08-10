/**
 * Student Portal Service - Core & Academic
 *
 * Student profile, grades, invoices, timetable, and course materials.
 */

import { backendApi } from '../backendApi';
import { prodConsole } from "@/lib/production-logger";
import { fetchAllStudentInvoiceRows } from '../financial/student-invoice-pages';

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

export interface StudentInvoice {
  id: string;
  invoice_number: string;
  total_amount: number;
  paid_amount: number;
  status: string;
  due_date: string;
  created_at: string;
  description: string | null;
  terms: {
    name: string;
  } | null;
  academic_years: {
    name: string;
  } | null;
}

export interface CourseMaterial {
  id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  file_url?: string;
  storage_path?: string;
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
  fine_amount?: number | null;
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
    const { data } = await backendApi.get<StudentGrade[]>(
      `/grades/student/${studentId}`,
      { params: { limit: 5 } }
    );
    return data;
  },

  /**
   * Get detailed grades for a student, optionally filtered by term
   */
  async getStudentGrades(studentId: string, termId?: string): Promise<DetailedGrade[]> {
    const { data } = await backendApi.get<DetailedGrade[]>(
      `/grades/student/${studentId}`,
      { params: termId && termId !== "all" ? { termId } : undefined }
    );
    return data;
  },

  /**
   * Get student invoices
   */
  async getStudentInvoices(studentId: string, _tenantId: string): Promise<StudentInvoice[]> {
    // Raw backend column is `amount_paid` (Decimal→string); map to `paid_amount` + coerce.
    type RawRow = Omit<StudentInvoice, 'paid_amount' | 'total_amount'> & { amount_paid?: number | string | null; total_amount?: number | string | null };
    const rows = await fetchAllStudentInvoiceRows<RawRow>(studentId);
    return rows.map(({ amount_paid, ...row }) => ({ ...row, total_amount: Number(row.total_amount ?? 0), paid_amount: Number(amount_paid ?? 0) }));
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

  /**
   * Get payments for invoices
   */
  async getStudentPayments(invoiceIds: string[], _tenantId: string): Promise<Record<string, unknown>[]> {
    if (invoiceIds.length === 0) return [];
    const { data } = await backendApi.get<Record<string, unknown>[]>(
      '/finance/payments/by-invoices',
      { params: { invoiceIds: invoiceIds.join(',') } }
    );
    return data;
  },

  /**
   * Get timetable entries across a student's class sections. Fan out per class
   * over GET /timetables/class/:id/schedule (STUDENT-gated, plural controller;
   * the old singular /timetable/by-classes 404'd) and flatten for aggregation.
   */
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

  /**
   * Get course materials
   */
  async getCourseMaterials(courseIds: string[], _tenantId: string): Promise<CourseMaterial[]> {
    if (courseIds.length === 0) return [];
    const { data } = await backendApi.get<CourseMaterial[]>(
      '/academic/materials/by-courses',
      { params: { courseIds: courseIds.join(',') } }
    );
    return data;
  },

  /**
   * Get signed URL for file download via the backend files API.
   */
  async getSignedUrl(fileId: string): Promise<string | null> {
    try {
      const { data } = await backendApi.get<{ signedUrl?: string }>(`/files/${fileId}`);
      return data?.signedUrl ?? null;
    } catch (error) {
      prodConsole.error("Failed to get signed URL from backend:", error);
      return null;
    }
  },

  /**
   * Get borrowed books for a student
   */
  async getBorrowedBooks(studentId: string, _tenantId: string): Promise<LibraryTransaction[]> {
    // Raw rows are library_borrowings: borrowed_date/returned_date/borrower_id + Decimal
    // fine_amount (string); map to issue_date/return_date/student_id + coerce (mirrors invoices).
    type RawRow = Omit<LibraryTransaction, 'issue_date' | 'return_date' | 'student_id' | 'fine_amount'> & {
      borrowed_date: string; returned_date?: string | null; borrower_id: string; fine_amount?: number | string | null;
    };
    const { data } = await backendApi.get<RawRow[]>(`/library/borrowings/student/${studentId}`);
    return (data ?? []).map(({ borrowed_date, returned_date, borrower_id, fine_amount, ...row }) => ({
      ...row, issue_date: borrowed_date, return_date: returned_date ?? null, student_id: borrower_id, fine_amount: Number(fine_amount ?? 0),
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
