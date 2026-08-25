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
