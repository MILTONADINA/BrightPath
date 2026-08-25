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
