/**
 * Offline-recovery profile admission API (feature 28, FR-006).
 *
 * Read-only: GET /offline/recovery/boundary (any authenticated user, the
 * boundary statement for the caller's server-derived profile) and
 * GET /offline/recovery/admissions (operator read of admitted tuples; needs
 * the audit/ops capability, which is deny-by-default until OWNER-GRANT-001).
 * Neither route has a write path: admission changes only through the signed
 * release profile (ADR-007). Tenant and profile are derived on the server;
 * nothing here sends a country, locale or profile selector.
 */

import axios from 'axios';
import { backendApi } from './backendApi';

/** Boundary statement; "none" when the profile has no offline-capable portion. */
export interface OfflineRecoveryBoundary {
  profile_id: string;
  profile_generation: number;
  offline_capable_portion: 'none' | string[];
  recovery_point: 'none' | 'server_acknowledged_only';
  attention_states_owner: 'BPB-API-SYNC';
  evidence_cohort_ids: string[];
}

/** One admitted tuple: claim, operation id and cohort id only, no personal data. */
export interface OfflineRecoveryAdmissionTuple {
  profile_id: string;
  country_code: string;
  institution_type: string;
  catalogue_operation_id: string;
  evidence_cohort_id: string;
  effective_from: string;
  effective_to: string | null;
  profile_generation: number;
  stale: boolean;
}

export interface OfflineRecoveryAdmissionPage {
  data: OfflineRecoveryAdmissionTuple[];
  next_cursor: string | null;
}

/** Server maximum page size for the admissions read. */
export const OFFLINE_RECOVERY_ADMISSIONS_PAGE_LIMIT = 100;

export async function fetchOfflineRecoveryBoundary(): Promise<OfflineRecoveryBoundary> {
  const { data } = await backendApi.get<OfflineRecoveryBoundary>(
    '/offline/recovery/boundary',
  );
  return data;
}

export async function fetchOfflineRecoveryAdmissions(
  cursor?: string | null,
  limit: number = OFFLINE_RECOVERY_ADMISSIONS_PAGE_LIMIT,
): Promise<OfflineRecoveryAdmissionPage> {
  const params: Record<string, string | number> = {
    limit: Math.min(Math.max(limit, 1), OFFLINE_RECOVERY_ADMISSIONS_PAGE_LIMIT),
  };
  if (cursor) params.cursor = cursor;
  const { data } = await backendApi.get<OfflineRecoveryAdmissionPage>(
    '/offline/recovery/admissions',
    { params },
  );
  return data;
}

/** True when the server refused the caller the audit/ops capability. */
export function isOfflineRecoveryReadDenied(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 403;
}

/** Display form of the boundary statement's offline-capable portion. */
export function describeOfflineCapablePortion(
  boundary: Pick<OfflineRecoveryBoundary, 'offline_capable_portion'>,
): string {
  const portion = boundary.offline_capable_portion;
  if (portion === 'none' || portion.length === 0) return 'none';
  return portion.join(', ');
}
