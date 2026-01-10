/**
 * Health Services / Clinic API
 *
 * Manage clinic visits, immunizations, and health screening.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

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
  attended_by?: string;
  notes?: string;
}): Promise<ClinicVisit> {
  const { data } = await backendApi.post<ClinicVisit>('/health/clinic-visits', input);
  return data;
}

export async function updateClinicVisit(
  id: string,
  input: Partial<ClinicVisit>
): Promise<ClinicVisit> {
  const { data } = await backendApi.patch<ClinicVisit>(`/health/clinic-visits/${id}`, input);
  return data;
}

export async function fetchClinicVisits(params: {
  studentId?: string;
  startDate?: string;
  endDate?: string;
  attendedBy?: string;
}): Promise<ClinicVisit[]> {
  const { data } = await backendApi.get<ClinicVisit[]>('/health/clinic-visits', { params });
  return data;
}

export async function getStudentClinicHistory(studentId: string): Promise<ClinicVisit[]> {
  const { data } = await backendApi.get<ClinicVisit[]>(
    `/health/students/${studentId}/clinic-history`
  );
  return data;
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
  }>('/health/clinic-visits/statistics', { params: { startDate, endDate } });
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
  const { data } = await backendApi.post<ImmunizationRecord>('/health/immunizations', input);
  return data;
}

export async function verifyImmunization(id: string): Promise<void> {
  await backendApi.post(`/health/immunizations/${id}/verify`);
}

export async function fetchImmunizationRecords(
  studentId: string
): Promise<ImmunizationRecord[]> {
  const { data } = await backendApi.get<ImmunizationRecord[]>(
    `/health/students/${studentId}/immunizations`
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
  >('/health/immunizations/upcoming', { params: { daysAhead } });
  return data;
}

export async function getImmunizationCoverage(
  vaccineNames?: string[]
): Promise<Record<string, { total: number; vaccinated: number; rate: number }>> {
  const { data } = await backendApi.get<
    Record<string, { total: number; vaccinated: number; rate: number }>
  >('/health/immunizations/coverage', {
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

export interface MedicalRecord {
  id: string;
  student_id: string;
  tenant_id: string;
  blood_type?: string;
  allergies?: string[];
  medications?: string[];
  conditions?: string[];
  emergency_contact?: string;
  emergency_phone?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export async function fetchMedicalRecords(_tenantId?: string): Promise<MedicalRecord[]> {
  const { data } = await backendApi.get<MedicalRecord[]>('/health/medical-records');
  return data;
}

export async function fetchMedicalRecordByStudent(
  studentId: string
): Promise<MedicalRecord | null> {
  const { data } = await backendApi.get<MedicalRecord | null>(
    `/health/students/${studentId}/medical-record`
  );
  return data;
}

export async function createMedicalRecord(
  input: Record<string, unknown>,
  _tenantId?: string
): Promise<MedicalRecord> {
  const { data } = await backendApi.post<MedicalRecord>('/health/medical-records', input);
  return data;
}

export async function updateMedicalRecord(
  studentId: string,
  updates: Record<string, unknown>
): Promise<MedicalRecord> {
  const { data } = await backendApi.patch<MedicalRecord>(
    `/health/students/${studentId}/medical-record`,
    updates
  );
  return data;
}

export async function deleteMedicalRecord(studentId: string): Promise<void> {
  await backendApi.delete(`/health/students/${studentId}/medical-record`);
}

// ============= TENANT-SCOPED CLINIC VISITS (for hooks) =============

export async function fetchClinicVisitsForTenant(
  _tenantId?: string
): Promise<ClinicVisit[]> {
  const { data } = await backendApi.get<ClinicVisit[]>('/health/clinic-visits');
  return data;
}

export async function createClinicVisitWithTenant(
  input: {
    student_id: string;
    visit_date?: string;
    visit_time?: string;
    reason?: string;
    complaint?: string;
    treatment?: string;
    status?: string;
    notes?: string;
  },
  _tenantId?: string,
  _attendedBy?: string
): Promise<ClinicVisit> {
  const { data } = await backendApi.post<ClinicVisit>('/health/clinic-visits', input);
  return data;
}
