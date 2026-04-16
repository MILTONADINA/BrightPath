/**
 * Parent Portal API - Student Data Cards
 *
 * Direct DB replacement helpers for student grades, attendance, fees, and progress.
 */

import { backendApi } from '../backendApi';

// ============================================================================
// STUDENT GRADES CARD (direct DB replacement helpers)
// ============================================================================

export interface StudentGradeSnapshot {
  name: string;
  score: number;
  grade: string;
  trend?: string;
}

export interface StudentGradesCardData {
  subjects: StudentGradeSnapshot[];
  overallAverage: number;
}

export async function fetchStudentGradesCard(studentId: string): Promise<StudentGradesCardData> {
  const { data } = await backendApi.get<StudentGradesCardData>(`/grades/student/${studentId}/card`);
  return data;
}

// ============================================================================
// STUDENT ATTENDANCE OVERVIEW (direct DB replacement)
// ============================================================================

export interface StudentAttendanceStats {
  present: number;
  absent: number;
  late: number;
  total: number;
  rate: number;
}

export async function fetchStudentAttendanceStats(studentId: string): Promise<StudentAttendanceStats> {
  const { data } = await backendApi.get<StudentAttendanceStats>(`/attendance/student/${studentId}/stats`);
  return data;
}

// ============================================================================
// FEE STATUS (direct DB replacement)
// ============================================================================

export interface StudentInvoice {
  id: string;
  invoice_number: string;
  total_amount: number;
  paid_amount: number;
  balance: number;
  status: string;
  due_date: string;
}

export interface StudentPayment {
  id: string;
  amount: number;
  payment_method: string;
  transaction_reference: string | null;
  payment_date: string;
  status: string;
}

export async function fetchStudentInvoices(studentId: string): Promise<StudentInvoice[]> {
  const { data } = await backendApi.get<StudentInvoice[]>(`/finance/students/${studentId}/invoices`);
  return data;
}

export async function fetchStudentPayments(studentId: string): Promise<StudentPayment[]> {
  const { data } = await backendApi.get<StudentPayment[]>(`/finance/students/${studentId}/payments`);
  return data;
}

// ============================================================================
// STUDENT PROGRESS (direct DB replacement)
// ============================================================================

export interface TermInfo {
  id: string;
  name: string;
}

export interface SubjectPerformance {
  subject: string;
  term1: number | null;
  term2: number | null;
  term3: number | null;
  average: number;
  grade: string;
  position: number;
}

export async function fetchStudentSubjectPerformance(studentId: string): Promise<SubjectPerformance[]> {
  const { data } = await backendApi.get<SubjectPerformance[]>(`/grades/student/${studentId}/subject-performance`);
  return data;
}
