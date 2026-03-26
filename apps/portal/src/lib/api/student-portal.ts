/**
 * Student Portal Service - Backend-First Architecture
 * 
 * All data access goes through the NestJS backend API.
 * Direct Supabase client is only used for storage operations (signed URLs).
 */

import { backendApi } from './backendApi';
import { prodConsole } from "@/lib/production-logger";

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
  score: number | null;
  grade?: string;
  subjects: {
    id: string;
    name: string;
    code: string;
  } | null;
  assessments: {
    id: string;
    name: string;
    total_marks: number;
    date?: string;
  } | null;
}

export interface DetailedGrade {
  id: string;
  marks_obtained: number;
  grade: string;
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

export interface AttendanceRecord {
  id: string;
  date: string;
  status: AttendanceStatus;
  check_in_time?: string;
  check_out_time?: string;
  notes?: string;
}

// ============= BACKEND-FIRST SERVICE =============

export const studentPortalService = {
  /**
   * Get student profile by user ID
   */
  async getStudentProfile(userId: string): Promise<StudentProfileData | null> {
    const { data } = await backendApi.get<StudentProfileData | null>(
      `/students/profile/${userId}/enrollments`
    );
    return data;
  },

  /**
   * Get courses count for a student
   */
  async getCoursesCount(studentId: string, _tenantId: string): Promise<number> {
    const { data } = await backendApi.get<{ count: number }>(
      `/students/${studentId}/courses/count`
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
    const { data } = await backendApi.get<StudentInvoice[]>(
      `/finance/students/${studentId}/invoices`
    );
    return data;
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
   * Get timetable entries for class sections
   */
  async getLegacyTimetableEntries(classIds: string[]): Promise<unknown[]> {
    if (classIds.length === 0) return [];
    const { data } = await backendApi.get<unknown[]>(
      '/timetable/by-classes',
      { params: { classIds: classIds.join(',') } }
    );
    return data;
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
   * The backend verifies tenant ownership before generating the URL.
   * Expects `path` to be a file record ID (UUID) registered in the files table.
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
    const { data } = await backendApi.get<LibraryTransaction[]>(
      `/library/borrowings/student/${studentId}`
    );
    return data;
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
    const { data } = await backendApi.get(`/students/profile/${profileId}/enrollments`);
    return data;
  },

  /**
   * Get announcements for a tenant
   */
  async getAnnouncements(_tenantId: string): Promise<{
    id: string;
    subject: string;
    body: string;
    type: string;
    priority?: string;
    created_at: string;
    sent_at?: string;
    profiles?: { full_name: string } | null;
  }[]> {
    const { data } = await backendApi.get<{
      id: string;
      subject: string;
      body: string;
      type: string;
      priority?: string;
      created_at: string;
      sent_at?: string;
      profiles?: { full_name: string } | null;
    }[]>('/communication/announcements', {
      params: { type: 'announcement', limit: 50 }
    });
    return data;
  },

  /**
   * Get messages for a student
   */
  async getStudentMessages(profileId: string, _tenantId: string): Promise<{
    id: string;
    subject: string;
    body: string;
    created_at: string;
    read_at?: string;
    sender?: { full_name: string } | null;
  }[]> {
    const { data } = await backendApi.get<{
      id: string;
      subject: string;
      body: string;
      created_at: string;
      read_at?: string;
      sender?: { full_name: string } | null;
    }[]>('/communication/messages/inbox', {
      params: { recipientId: profileId, limit: 50 }
    });
    return data;
  },

  /**
   * Get children linked to a parent
   */
  async getParentChildren(parentUserId: string): Promise<{
    id: string;
    full_name: string;
    admission_number?: string;
  }[]> {
    const { data } = await backendApi.get<{
      id: string;
      full_name: string;
      admission_number?: string;
    }[]>(`/parents/${parentUserId}/children`);
    return data;
  },

  /**
   * Get invoices for a child (parent view)
   */
  async getChildInvoices(studentId: string, _tenantId: string): Promise<{
    id: string;
    invoice_number: string;
    total_amount: number;
    paid_amount: number;
    status: string;
    due_date: string | null;
    created_at: string;
    description: string | null;
    academic_years?: { name: string } | null;
    terms?: { name: string } | null;
  }[]> {
    const { data } = await backendApi.get<{
      id: string;
      invoice_number: string;
      total_amount: number;
      paid_amount: number;
      status: string;
      due_date: string | null;
      created_at: string;
      description: string | null;
      academic_years?: { name: string } | null;
      terms?: { name: string } | null;
    }[]>(`/finance/students/${studentId}/invoices`);
    return data;
  },

  /**
   * Get payments for child invoices
   */
  async getChildPayments(_tenantId: string, invoiceIds: string[]): Promise<{
    id: string;
    amount: number;
    payment_method: string | null;
    payment_reference: string | null;
    status: string;
    paid_at: string | null;
    created_at: string;
    invoices?: { invoice_number: string; description: string | null } | null;
  }[]> {
    if (invoiceIds.length === 0) return [];
    const { data } = await backendApi.get<{
      id: string;
      amount: number;
      payment_method: string | null;
      payment_reference: string | null;
      status: string;
      paid_at: string | null;
      created_at: string;
      invoices?: { invoice_number: string; description: string | null } | null;
    }[]>('/finance/payments/by-invoices', {
      params: { invoiceIds: invoiceIds.join(',') }
    });
    return data;
  },

  /**
   * Get parent profile
   */
  async getParentProfile(userId: string): Promise<{
    id: string;
    full_name: string | null;
    email: string | null;
    phone: string | null;
    [key: string]: unknown;
  } | null> {
    const { data } = await backendApi.get<{
      id: string;
      full_name: string | null;
      email: string | null;
      phone: string | null;
      [key: string]: unknown;
    } | null>(`/users/profile/${userId}`);
    return data;
  },

  /**
   * Get notification preferences
   */
  async getNotificationPreferences(userId: string): Promise<{
    email_enabled?: boolean;
    sms_enabled?: boolean;
    whatsapp_enabled?: boolean;
    marketing_enabled?: boolean;
    photo_consent?: boolean;
    data_sharing_consent?: boolean;
  } | null> {
    const { data } = await backendApi.get<{
      email_enabled?: boolean;
      sms_enabled?: boolean;
      whatsapp_enabled?: boolean;
      marketing_enabled?: boolean;
      photo_consent?: boolean;
      data_sharing_consent?: boolean;
    } | null>(`/users/profile/${userId}/notification-preferences`);
    return data;
  },

  /**
   * Update parent profile
   */
  async updateParentProfile(userId: string, profileData: {
    full_name?: string;
    phone?: string;
  }): Promise<void> {
    await backendApi.patch(`/users/profile/${userId}`, profileData);
  },

  /**
   * Upsert notification preferences
   */
  async upsertNotificationPreferences(_userId: string, _tenantId: string, prefs: {
    email_enabled?: boolean;
    sms_enabled?: boolean;
    whatsapp_enabled?: boolean;
    marketing_enabled?: boolean;
    photo_consent?: boolean;
    data_sharing_consent?: boolean;
  }): Promise<void> {
    await backendApi.post('/users/notification-preferences', prefs);
  },

  /**
   * Get payment receipts for an invoice
   */
  async getPaymentReceipts(invoiceId: string): Promise<{
    id: string;
    receipts?: {
      receipt_number: string;
      issued_at: string;
    } | null;
  }[]> {
    const { data } = await backendApi.get<{
      id: string;
      receipts?: {
        receipt_number: string;
        issued_at: string;
      } | null;
    }[]>(`/finance/invoices/${invoiceId}/receipts`);
    return data;
  },

  /**
   * Get student class info (teacher assignments)
   */
  async getStudentClassInfo(studentId: string, _schoolId: string): Promise<{
    classTeacher: {
      id: string;
      name: string;
      email: string;
    } | null;
    subjectTeachers: {
      id: string;
      name: string;
      email: string;
      subject: string;
    }[];
    className: string;
  } | null> {
    const { data } = await backendApi.get<{
      classTeacher: {
        id: string;
        name: string;
        email: string;
      } | null;
      subjectTeachers: {
        id: string;
        name: string;
        email: string;
        subject: string;
      }[];
      className: string;
    } | null>(`/students/${studentId}/class-info`);
    return data;
  },

  /**
   * Get school principal
   */
  async getSchoolPrincipal(schoolId: string): Promise<{
    id: string;
    name: string;
    email: string;
  } | null> {
    const { data } = await backendApi.get<{
      id: string;
      name: string;
      email: string;
    } | null>(`/organization/schools/${schoolId}/principal`);
    return data;
  }
};
