import { backendApi } from '../backendApi';

/**
 * At-risk students — backed by GET /analytics/advanced/students-at-risk.
 * Tenant is derived server-side from the JWT; the client sends no tenant id.
 * Mirrors the backend `computeAtRiskStudents` shape (engagement-risk.util.ts).
 */
export interface StudentAtRisk {
  id: string;
  name: string;
  admissionNumber: string;
  class: string;
  riskScore: number;
  riskLevel: 'high' | 'medium' | 'low';
  reasons: string[];
  averageGrade: number;
  attendanceRate: number;
}

export async function fetchStudentsAtRisk(): Promise<StudentAtRisk[]> {
  const { data } = await backendApi.get<StudentAtRisk[]>(
    '/analytics/advanced/students-at-risk',
  );
  return Array.isArray(data) ? data : [];
}
