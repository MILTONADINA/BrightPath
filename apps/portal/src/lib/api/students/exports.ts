/**
 * CSV export reads for students and staff.
 *
 * Split out of ./core.ts to keep that file under the portal 300-line gate; the
 * barrel re-exports both, so `@/lib/api/students` imports are unchanged.
 */

import { backendApi } from '../backendApi';
import {
  assertOrganizationScopeUnsupported,
  normalizeOrganizationScope,
} from './org-scope';

/** One row of GET /export/students/json. */
export interface StudentExport {
  full_name: string | null;
  email: string | null;
  phone: string | null;
  date_of_birth: string | null;
  gender: string | null;
  admission_number: string;
  admission_date: string | null;
  status: string;
  guardian_name: string | null;
  guardian_phone: string | null;
  guardian_email: string | null;
  guardian_relationship: string | null;
  medical_info: string | null;
}

/** One row of GET /export/staff/json. */
export interface StaffExport {
  full_name: string | null;
  email: string | null;
  phone: string | null;
  employee_number: string;
  hire_date: string | null;
  role: string;
}

/**
 * Fetch students for CSV export via the backend export endpoint.
 *
 * INV-TENANCY-003. The school uuid used to be transmitted as `tenantId` — a
 * parameter `GET /export/students/json` does not bind (it exports
 * `.eq('tenant_id', req.user.tenant_id)`), under a name that would become a
 * cross-tenant read the day anyone did bind it. The export is tenant-wide by
 * construction, so a school-scoped export is REFUSED rather than silently
 * handing school A a file containing school B's students.
 *
 * A caller with no school scope (a single-organization tenant, where the
 * tenant IS the school) is unaffected.
 */
export async function fetchStudentsForExport(
  schoolId?: string,
): Promise<StudentExport[]> {
  assertOrganizationScopeUnsupported(
    'Student export',
    normalizeOrganizationScope(schoolId),
    'GET /export/students/json exports the whole tenant and binds no organization parameter.',
  );
  const { data } = await backendApi.get<StudentExport[]>(
    '/export/students/json',
  );
  return data || [];
}

/**
 * Fetch staff for CSV export.
 *
 * Same shape, same refusal as fetchStudentsForExport — `GET /export/staff/json`
 * is tenant-wide and binds no organization parameter (INV-TENANCY-003).
 */
export async function fetchStaffForExport(
  schoolId?: string,
): Promise<StaffExport[]> {
  assertOrganizationScopeUnsupported(
    'Staff export',
    normalizeOrganizationScope(schoolId),
    'GET /export/staff/json exports the whole tenant and binds no organization parameter.',
  );
  const { data } = await backendApi.get<StaffExport[]>(
    '/export/staff/json',
  );
  return data || [];
}
