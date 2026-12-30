/** Feature 17 D17-HIRE: record an existing school member as staff. */
import { backendApi } from '@/lib/api/backend-api-client';

export interface StaffCandidate {
  userId: string;
  displayName: string;
}

export interface StaffCandidatePage {
  items: StaffCandidate[];
  nextCursor: string | null;
}

export interface HiredStaffRecord {
  staffId: string;
  userId: string;
  organizationId: string;
  accessGranted: false;
}

const school = (id: string) => `/schools/${encodeURIComponent(id)}`;

export async function fetchStaffCandidates(schoolId: string, after?: string): Promise<StaffCandidatePage> {
  const { data } = await backendApi.get<StaffCandidatePage>(`${school(schoolId)}/staff-candidates`, {
    params: { limit: 50, ...(after ? { after } : {}) },
  });
  return data;
}

/** One intent, one record: a retry of the same pick passes the same key. */
export async function hireExistingMember(
  schoolId: string,
  userId: string,
  idempotencyKey: string,
): Promise<HiredStaffRecord> {
  const { data } = await backendApi.post<HiredStaffRecord>(
    `${school(schoolId)}/staff-records`,
    { userId },
    { headers: { 'Idempotency-Key': idempotencyKey } },
  );
  return data;
}
