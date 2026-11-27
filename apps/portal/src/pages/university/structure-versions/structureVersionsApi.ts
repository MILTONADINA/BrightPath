import { backendApi } from '@/lib/api/backend-api-client';

/**
 * features/feature-62 FR-016..FR-018: portal client for faculty/department
 * versions and academic-office appointments. Every mutation sends a fresh
 * Idempotency-Key header and a body intent_id; a retry of the same attempt
 * reuses both so the server returns the same draft or fact.
 */

export interface StructureVersion {
  id: string;
  organization_id: string;
  stable_id: string;
  version_no: number;
  supersedes_id: string | null;
  description: string | null;
  publication_state: 'draft' | 'published';
  published_at: string | null;
  created_at: string;
  authority_effect: 'none';
  faculty_name?: string;
  faculty_code?: string;
  department_name?: string;
  department_code?: string;
  structure_model?: 'flat' | 'parented';
  faculty_version_id?: string | null;
  parent_department_version_id?: string | null;
}

export interface VersionPage {
  data: StructureVersion[];
  meta: { limit: number; hasMore: boolean; nextCursor: string | null };
}

export interface Appointment {
  id: string;
  stable_id: string;
  version_no: number;
  office_code: string;
  unit_kind: 'faculty' | 'department';
  unit_stable_id: string;
  unit_version_id: string;
  staff_id: string;
  effective_from: string;
  effective_to: string | null;
  ended_at: string | null;
  authority_effect: 'none';
}

export type UnitKind = 'faculty' | 'department';

export interface Attempt {
  intentId: string;
  idempotencyKey: string;
}

export function newAttempt(): Attempt {
  const id = crypto.randomUUID();
  return { intentId: id, idempotencyKey: id.replace(/-/g, '') };
}

const unitPath = (kind: UnitKind, stableId: string) =>
  `/university/${kind === 'faculty' ? 'faculties' : 'departments'}/${encodeURIComponent(stableId)}/versions`;

const headers = (attempt: Attempt) => ({ 'Idempotency-Key': attempt.idempotencyKey });

export async function listVersions(kind: UnitKind, stableId: string, cursor?: string): Promise<VersionPage> {
  const { data } = await backendApi.get<VersionPage>(unitPath(kind, stableId), {
    params: { limit: 25, ...(cursor ? { cursor } : {}) },
  });
  return data;
}

export async function createVersion(
  kind: UnitKind,
  stableId: string,
  attempt: Attempt,
  body: Record<string, unknown>,
): Promise<StructureVersion> {
  const { data } = await backendApi.post<StructureVersion>(
    unitPath(kind, stableId),
    { intent_id: attempt.intentId, ...body },
    { headers: headers(attempt) },
  );
  return data;
}

export async function publishVersion(
  kind: UnitKind,
  stableId: string,
  versionId: string,
  attempt: Attempt,
): Promise<StructureVersion> {
  const { data } = await backendApi.post<StructureVersion>(
    `${unitPath(kind, stableId)}/${encodeURIComponent(versionId)}/publish`,
    { intent_id: attempt.intentId },
    { headers: headers(attempt) },
  );
  return data;
}

export async function recordAppointment(attempt: Attempt, body: Record<string, unknown>): Promise<Appointment> {
  const { data } = await backendApi.post<Appointment>(
    '/university/appointments',
    { intent_id: attempt.intentId, ...body },
    { headers: headers(attempt) },
  );
  return data;
}

/** The server's stable error code (clients discriminate by code, never status). */
export function errorCode(error: unknown): string | null {
  const response = (error as { response?: { data?: unknown } })?.response?.data;
  if (!response || typeof response !== 'object') return null;
  const direct = (response as { code?: unknown }).code;
  if (typeof direct === 'string') return direct;
  const nested = (response as { error?: { code?: unknown } }).error?.code;
  return typeof nested === 'string' ? nested : null;
}

export const VERSION_CONFLICT = 'TERTIARY.VERSION.CONFLICT';
export const QUALIFICATION_MISSING = 'TERTIARY.OFFICE.QUALIFICATION_MISSING';
