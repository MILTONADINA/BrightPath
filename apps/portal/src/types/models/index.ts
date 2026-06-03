/**
 * CamelCase Model Types
 * Clean TypeScript interfaces with camelCase property names
 *
 * These types are used in components and hooks for better developer experience.
 * Use the caseTransformer utility to convert between these and database types.
 *
 * @example
 * import { AcademicYear } from '@/types/models';
 * import { fromDbFormat } from '@/lib/caseTransformer';
 *
 * const { data } = await supabase.from('academic_years').select('*');
 * const years: AcademicYear[] = fromDbFormat(data);
 */

// ============================================
// Core Entity Models
// ============================================

export interface AcademicYear {
  id: string;
  tenantId: string;
  schoolId: string;
  name: string;
  yearCode?: string;
  startDate: string;
  endDate: string;
  isCurrent?: boolean;
  status?: string;
  budget?: number;
  enrollmentTarget?: number;
  configuration?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

export interface Term {
  id: string;
  tenantId: string;
  academicYearId: string;
  name: string;
  termNumber?: number;
  startDate: string;
  endDate: string;
  isCurrent?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface School {
  id: string;
  tenantId: string;
  name: string;
  code?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  logo?: string;
  settings?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

export interface Tenant {
  id: string;
  name: string;
  slug?: string;
  tier?: string;
  status?: string;
  settings?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

// ============================================
// User & Profile Models
// ============================================

export interface Profile {
  id: string;
  tenantId?: string;
  schoolId?: string;
  email?: string;
  fullName?: string;
  phone?: string;
  avatar?: string;
  role?: string;
  status?: string;
  preferences?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserRole {
  id: string;
  userId: string;
  tenantId: string;
  role: string;
  schoolId?: string;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

// ============================================
// Student Models
// ============================================

export interface Student {
  id: string;
  tenantId: string;
  schoolId?: string;
  profileId?: string;
  firstName: string;
  lastName: string;
  middleName?: string;
  preferredName?: string;
  admissionNumber?: string;
  classSectionId?: string;
  enrollmentStatus?: string;
  dateOfBirth?: string;
  gender?: string;
  nationality?: string;
  address?: string;
  medicalNotes?: string;
  emergencyContact?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

export interface Enrollment {
  id: string;
  tenantId: string;
  studentId: string;
  classSectionId: string;
  academicYearId?: string;
  termId?: string;
  status?: string;
  enrolledAt?: string;
  withdrawnAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

// ============================================
// Class & Course Models
// ============================================

export interface ClassSection {
  id: string;
  tenantId: string;
  schoolId?: string;
  programId?: string;
  name: string;
  level?: string;
  stream?: string;
  academicYearId?: string;
  capacity?: number;
  roomNumber?: string;
  classteacherId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Course {
  id: string;
  tenantId: string;
  name: string;
  code?: string;
  departmentId?: string;
  programId?: string;
  description?: string;
  creditHours?: number;
  isElective?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Department {
  id: string;
  tenantId: string;
  schoolId?: string;
  name: string;
  code?: string;
  headOfDepartmentId?: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Program {
  id: string;
  tenantId: string;
  schoolId?: string;
  name: string;
  code?: string;
  description?: string;
  duration?: number;
  createdAt?: string;
  updatedAt?: string;
}

// ============================================
// Staff Models
// ============================================

export interface Staff {
  id: string;
  tenantId: string;
  profileId?: string;
  employeeId?: string;
  departmentId?: string;
  position?: string;
  hireDate?: string;
  status?: string;
  salary?: number;
  qualifications?: string[];
  metadata?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

// ============================================
// Academic Models
// ============================================

export interface Assessment {
  id: string;
  tenantId: string;
  courseId?: string;
  classSectionId?: string;
  termId?: string;
  name: string;
  type?: string;
  maxScore?: number;
  weight?: number;
  dueDate?: string;
  releasedAt?: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Grade {
  id: string;
  tenantId: string;
  studentId: string;
  assessmentId: string;
  score?: number;
  letterGrade?: string;
  comment?: string;
  gradedBy?: string;
  gradedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Assignment {
  id: string;
  tenantId: string;
  classSectionId?: string;
  courseId?: string;
  title: string;
  description?: string;
  instructions?: string;
  type?: string;
  status?: string;
  dueDate?: string;
  maxScore?: number;
  allowLateSubmission?: boolean;
  rubricId?: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AssignmentSubmission {
  id: string;
  tenantId: string;
  assignmentId: string;
  studentId: string;
  status?: string;
  submittedAt?: string;
  content?: string;
  score?: number;
  feedback?: string;
  gradedBy?: string;
  gradedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

// ============================================
// Attendance Models
// ============================================

export interface AttendanceSession {
  id: string;
  tenantId: string;
  classSectionId?: string;
  courseId?: string;
  sessionDate: string;
  sessionType?: string;
  startTime?: string;
  endTime?: string;
  takenBy?: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AttendanceRecord {
  id: string;
  tenantId: string;
  sessionId: string;
  studentId: string;
  status: string;
  notes?: string;
  markedAt?: string;
  markedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

// ============================================
// Finance Models
// ============================================

export interface Invoice {
  id: string;
  tenantId: string;
  studentId: string;
  invoiceNumber?: string;
  amount: number;
  balanceDue?: number;
  status?: string;
  dueDate?: string;
  description?: string;
  items?: Record<string, unknown>[];
  issuedAt?: string;
  paidAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Payment {
  id: string;
  tenantId: string;
  invoiceId?: string;
  studentId?: string;
  amount: number;
  method?: string;
  reference?: string;
  status?: string;
  transactionId?: string;
  paidAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FeeProfile {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  amount?: number;
  frequency?: string;
  items?: Record<string, unknown>[];
  createdAt?: string;
  updatedAt?: string;
}

// ============================================
// Communication Models
// ============================================

export interface Message {
  id: string;
  tenantId: string;
  senderId?: string;
  recipientId?: string;
  subject?: string;
  content: string;
  type?: string;
  status?: string;
  readAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Notification {
  id: string;
  tenantId?: string;
  userId: string;
  title: string;
  body?: string;
  type?: string;
  data?: Record<string, unknown>;
  readAt?: string;
  createdAt?: string;
}

export interface Announcement {
  id: string;
  tenantId: string;
  schoolId?: string;
  title: string;
  content: string;
  type?: string;
  priority?: string;
  targetAudience?: string[];
  publishedAt?: string;
  expiresAt?: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

// ============================================
// Library Models
// ============================================

export interface LibraryBook {
  id: string;
  tenantId: string;
  title: string;
  author?: string;
  isbn?: string;
  category?: string;
  publisher?: string;
  publicationYear?: number;
  totalCopies?: number;
  availableCopies?: number;
  location?: string;
  coverImage?: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LibraryTransaction {
  id: string;
  tenantId: string;
  bookId: string;
  borrowerId: string;
  borrowerType?: string;
  borrowedAt: string;
  dueDate: string;
  returnedAt?: string;
  status?: string;
  fineAmount?: number;
  createdAt?: string;
  updatedAt?: string;
}

// ============================================
// Audit & Activity Models
// ============================================

export interface AuditLog {
  id: string;
  tenantId?: string;
  userId?: string;
  action: string;
  entityType?: string;
  entityId?: string;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  createdAt?: string;
}

export interface Activity {
  id: string;
  tenantId?: string;
  userId?: string;
  type: string;
  description?: string;
  metadata?: Record<string, unknown>;
  createdAt?: string;
}

// ============================================
// Export all as namespace for convenience
// ============================================

export type {
  AcademicYear as AcademicYearModel,
  Term as TermModel,
  School as SchoolModel,
  Tenant as TenantModel,
  Profile as ProfileModel,
  Student as StudentModel,
  ClassSection as ClassSectionModel,
  Course as CourseModel,
  Staff as StaffModel,
};
