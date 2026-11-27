/**
 * Health Services / Clinic API
 *
 * Manage clinic visits, immunizations, and health screening.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { fetchAllNumberedRows } from './pagination';
import type { MedicalRecord } from './health-medical';
export {
  fetchMedicalRecords,
  fetchMedicalRecordStatistics,
  fetchMedicalRecordByStudent,
  createMedicalRecord,
  updateMedicalRecord,
  deleteMedicalRecord,
} from './health-medical';
export type { MedicalRecord, MedicalRecordPage } from './health-medical';

// ============= INTERFACES =============

export interface ClinicVisit {
  id: string;
  tenant_id: string;
  student_id: string;
  visit_date: string;
  visit_time: string;
  complaint: string;
  diagnosis?: string;
  treatment?: string;
  prescription?: string;
  temperature?: number;
  blood_pressure?: string;
  weight?: number;
  referred_to?: string;
  return_to_class: boolean;
  attended_by?: string;
  notes?: string;
  status: 'observation' | 'discharged' | 'admitted' | 'referred';
  created_at: string;
  updated_at: string;
}

export interface ImmunizationRecord {
  id: string;
  tenant_id: string;
  student_id: string;
  vaccine_name: string;
  vaccine_code?: string;
  dose_number?: number;
  administration_date: string;
  next_dose_date?: string;
  administered_by?: string;
  clinic_facility?: string;
  batch_number?: string;
  side_effects?: string;
  verified: boolean;
  created_at: string;
  updated_at: string;
}

// ============= CLINIC VISITS =============

export async function recordClinicVisit(input: {
  student_id: string;
  complaint: string;
  diagnosis?: string;
  treatment?: string;
  prescription?: string;
  temperature?: number;
  blood_pressure?: string;
  weight?: number;
  referred_to?: string;
  return_to_class?: boolean;
  notes?: string;
}): Promise<ClinicVisit> {
  const { data } = await backendApi.post<ClinicVisit>('/clinic-visits', input);
  return data;
}

export async function updateClinicVisit(
  id: string,
  input: Partial<ClinicVisit>
): Promise<ClinicVisit> {
  const { data } = await backendApi.patch<ClinicVisit>(`/clinic-visits/${id}`, input);
  return data;
}

export async function fetchClinicVisits(params: {
  studentId?: string;
  startDate?: string;
  endDate?: string;
  attendedBy?: string;
}): Promise<ClinicVisit[]> {
  return fetchAllNumberedRows<ClinicVisit>(
    (page) => backendApi.get('/clinic-visits', {
      params: { ...params, page, limit: 100 },
    }),
    { resource: 'Clinic visit interval' },
  );
}

export async function getStudentClinicHistory(studentId: string): Promise<ClinicVisit[]> {
  return fetchAllNumberedRows<ClinicVisit>(
    (page) => backendApi.get(`/clinic-visits/student/${studentId}`, {
      params: { page, limit: 100 },
    }),
    { resource: 'Student clinic history' },
  );
}

export async function getClinicStatistics(
  startDate?: string,
  endDate?: string
): Promise<{
  totalVisits: number;
  byComplaint: Record<string, number>;
  referrals: number;
}> {
  const { data } = await backendApi.get<{
    totalVisits: number;
    byComplaint: Record<string, number>;
    referrals: number;
  }>('/clinic-visits/statistics', { params: { startDate, endDate } });
  return data;
}

// ============= IMMUNIZATION RECORDS =============

export async function recordImmunization(input: {
  student_id: string;
  vaccine_name: string;
  vaccine_code?: string;
  dose_number?: number;
  administration_date: string;
  next_dose_date?: string;
  administered_by?: string;
  clinic_facility?: string;
  batch_number?: string;
  side_effects?: string;
}): Promise<ImmunizationRecord> {
  const { data } = await backendApi.post<ImmunizationRecord>('/immunizations', input);
  return data;
}

export async function verifyImmunization(id: string): Promise<void> {
  await backendApi.post(`/immunizations/${id}/verify`);
}

export async function fetchImmunizationRecords(
  studentId: string
): Promise<ImmunizationRecord[]> {
  const { data } = await backendApi.get<ImmunizationRecord[]>(
    `/immunizations/student/${studentId}`
  );
  return data;
}

export async function getUpcomingVaccinations(
  daysAhead = 30
): Promise<
  Array<{
    student_id: string;
    vaccine_name: string;
    next_dose_date: string;
    student_name?: string;
  }>
> {
  const { data } = await backendApi.get<
    Array<{
      student_id: string;
      vaccine_name: string;
      next_dose_date: string;
      student_name?: string;
    }>
  >('/immunizations/upcoming', { params: { daysAhead } });
  return data;
}

export async function getImmunizationCoverage(
  vaccineNames?: string[]
): Promise<Record<string, { total: number; vaccinated: number; rate: number }>> {
  const { data } = await backendApi.get<
    Record<string, { total: number; vaccinated: number; rate: number }>
  >('/immunizations/coverage', {
    params: { vaccines: vaccineNames?.join(',') },
  });
  return data;
}

// ============= HEALTH SCREENING =============

export async function getStudentHealthProfile(studentId: string): Promise<{
  clinicVisits: ClinicVisit[];
  immunizations: ImmunizationRecord[];
  medicalRecord: MedicalRecord | null;
}> {
  const { data } = await backendApi.get<{
    clinicVisits: ClinicVisit[];
    immunizations: ImmunizationRecord[];
    medicalRecord: MedicalRecord | null;
  }>(`/health/students/${studentId}/profile`);
  return data;
}

// ============= MEDICAL RECORDS =============

// ============= TENANT-SCOPED CLINIC VISITS (for hooks) =============

export async function fetchClinicVisitsForTenant(
  _tenantId?: string
): Promise<ClinicVisit[]> {
  return fetchClinicVisits({});
}

export async function createClinicVisitWithTenant(
  input: {
    student_id: string;
    visit_date?: string;
    visit_time?: string;
    complaint?: string;
    /** @deprecated UI alias for `complaint`. */
    reason?: string;
    treatment?: string;
    status?: 'observation' | 'discharged' | 'admitted' | 'referred';
    notes?: string;
  },
  _tenantId?: string,
  _attendedBy?: string
): Promise<ClinicVisit> {
  // Map to the canonical CreateClinicVisitDto whitelist (the backend runs
  // forbidNonWhitelisted): `reason` is the UI label for `complaint`, and only
  // DTO-recognised keys are forwarded. tenant_id/attended_by are derived server-side.
  const payload: Record<string, unknown> = {
    student_id: input.student_id,
    complaint: input.complaint ?? input.reason ?? '',
  };
  if (input.status) payload.status = input.status;
  if (input.treatment) payload.treatment = input.treatment;
  if (input.visit_date) payload.visit_date = input.visit_date;
  if (input.visit_time) payload.visit_time = input.visit_time;
  if (input.notes) payload.notes = input.notes;
  const { data } = await backendApi.post<ClinicVisit>('/clinic-visits', payload);
  return data;
}
