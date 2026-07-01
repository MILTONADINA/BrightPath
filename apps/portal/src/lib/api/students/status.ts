/**
 * Student status mutation.
 *
 * Kept in a sibling file (not core.ts) so core stays under the portal 300-line
 * gate. The barrel re-exports this, so `studentsApi.setStudentStatus` resolves.
 */

import { backendApi } from '../backendApi';
import type { Student } from './core';

/**
 * Change a student's status via the dedicated PATCH /students/:id/status
 * endpoint (UpdateStudentStatusDto { status }). The general PATCH /students/:id
 * whitelists only demographic fields, so sending `current_status` there is
 * rejected (400) by the global ValidationPipe — this route is the correct one.
 */
export async function setStudentStatus(id: string, status: string): Promise<Student> {
  const { data } = await backendApi.patch<Student>(`/students/${id}/status`, { status });
  return data;
}
