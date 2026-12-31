import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/api/backendApi';
import { OWNER_ONBOARDING_STEPS } from '@/types/onboarding';

export interface FirstRunScope { tenantId: string; schoolId: string; personId: string }
export interface FirstRunStats {
  totalStudents: number;
  totalStaff: number;
  totalClasses: number;
  pendingInvites: number;
}
export type ApprovalRequirement =
  | { status: 'not-required' }
  | { status: 'required'; approverId: string | null; subjectId: string };
export interface FirstRunPort {
  readStats(scope: FirstRunScope, signal: AbortSignal): Promise<FirstRunStats>;
  readProgress(scope: FirstRunScope, signal: AbortSignal): Promise<string[]>;
  readApproval(scope: FirstRunScope, signal: AbortSignal): Promise<ApprovalRequirement>;
}

export class FirstRunUnavailable extends Error {}
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const count = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const path = (value: string) => value.replace(/^\/api\/v1/, '');

export function decodeStats(value: unknown): FirstRunStats {
  if (!record(value) || !count(value.totalStudents) || !count(value.totalStaff) ||
      !count(value.totalClasses) || !count(value.pendingInvites)) {
    throw new Error('Dashboard counts could not be verified.');
  }
  return { totalStudents: value.totalStudents, totalStaff: value.totalStaff,
    totalClasses: value.totalClasses, pendingInvites: value.pendingInvites };
}

/** Saved wizard progress is not proof of policy publication or usable business data. */
export function decodeProgress(value: unknown, scope: FirstRunScope): string[] {
  if (!record(value) || !Array.isArray(value.data) || !record(value.meta) ||
      typeof value.meta.hasMore !== 'boolean') throw new Error('Invalid setup progress.');
  const row: unknown = value.data.find((item: unknown) => record(item) &&
    item.persona === 'school_admin' && item.tenant_id === scope.tenantId &&
    item.user_id === scope.personId);
  if (row === undefined) {
    if (value.meta.hasMore) throw new Error('Setup progress is incomplete.');
    return [];
  }
  if (!record(row) || !Array.isArray(row.completed_steps)) throw new Error('Invalid saved setup steps.');
  return row.completed_steps.map((id: unknown) => {
    if (typeof id !== 'string' || !OWNER_ONBOARDING_STEPS.some((step) => step.id === id)) {
      throw new Error('Unrecognized saved setup step.');
    }
    return id;
  });
}

/** Generated operation paths, shared cookie transport, no client-selected API scope. */
export const firstRunPort: FirstRunPort = {
  async readStats(_scope, signal) {
    const { data } = await backendApi.get<unknown>(
      path(API_OPERATIONS.AnalyticsController_getDashboardStats.path), { signal },
    );
    return decodeStats(data);
  },
  async readProgress(scope, signal) {
    const { data } = await backendApi.get<unknown>(
      path(API_OPERATIONS.OnboardingController_getOnboardingState.path),
      { signal, params: { limit: 100 } },
    );
    return decodeProgress(data, scope);
  },
  async readApproval() {
    // The grants builder owns the school-named approver issuer and generated read.
    throw new FirstRunUnavailable('Approver lookup is not available yet.');
  },
};

const RELEASE_REFUSALS = ['RELEASE.OPERATION.DISABLED', 'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.AUTHORITY.UNAVAILABLE'];
/** The operation exists; this caller may not use it. Role guards answer OPERATION.NOT_PERMITTED. */
const AUTHORITY_REFUSALS = ['OPERATION.NOT_PERMITTED', 'ACCESS.AUTHORITY.DENIED',
  'AUTHORIZATION_DENIED', 'FORBIDDEN'];

function refusalCode(error: unknown): string {
  if (!record(error) || !record(error.response) || !record(error.response.data)) return '';
  const envelope = error.response.data.error;
  return record(envelope) ? String(envelope.code) : '';
}

export function isFirstRunDenial(error: unknown): boolean {
  return AUTHORITY_REFUSALS.includes(refusalCode(error));
}

export function isFirstRunRefusal(error: unknown): boolean {
  return error instanceof FirstRunUnavailable || isFirstRunDenial(error) ||
    RELEASE_REFUSALS.includes(refusalCode(error));
}
