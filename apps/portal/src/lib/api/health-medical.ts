import { backendApi } from './backendApi';

export interface MedicalRecord {
  id: string;
  student_id: string;
  tenant_id: string;
  blood_group?: string;
  genotype?: string;
  known_allergies?: string;
  current_medications?: string;
  medical_conditions?: string;
  emergency_medical_contact?: string;
  students?: {
    id: string;
    admission_number?: string;
    first_name?: string;
    last_name?: string;
  };
  created_at: string;
  updated_at: string;
}

export interface MedicalRecordPage {
  items: MedicalRecord[];
  meta: { page: number; limit: number; total: number; hasMore: boolean };
}

export async function fetchMedicalRecords(
  _tenantId?: string,
  page = 1,
  limit = 50,
  search?: string,
): Promise<MedicalRecordPage> {
  const { data } = await backendApi.get<MedicalRecordPage>('/medical-records', {
    params: { page, limit, ...(search ? { search } : {}) },
  });
  return data;
}

export async function fetchMedicalRecordStatistics(): Promise<{
  totalRecords: number;
  conditionsFlagged: number;
  allergiesFlagged: number;
}> {
  const { data } = await backendApi.get<{
    totalRecords: number;
    conditionsFlagged: number;
    allergiesFlagged: number;
  }>('/medical-records/statistics');
  return data;
}

export async function fetchMedicalRecordByStudent(studentId: string): Promise<MedicalRecord | null> {
  const { data } = await backendApi.get<MedicalRecord | null>(`/medical-records/student/${studentId}`);
  return data;
}

export async function createMedicalRecord(input: Record<string, unknown>, _tenantId?: string): Promise<MedicalRecord> {
  const { data } = await backendApi.post<MedicalRecord>('/medical-records', input);
  return data;
}

export async function updateMedicalRecord(studentId: string, updates: Record<string, unknown>): Promise<MedicalRecord> {
  const { data } = await backendApi.patch<MedicalRecord>(`/medical-records/student/${studentId}`, updates);
  return data;
}

export async function deleteMedicalRecord(studentId: string): Promise<void> {
  await backendApi.delete(`/medical-records/student/${studentId}`);
}
