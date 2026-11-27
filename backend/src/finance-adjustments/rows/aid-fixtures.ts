import {
  APPROVER,
  INTENT,
  PREPARER,
  SCHOOL,
  STUDENT,
  TENANT,
} from './row-fixtures';

export const POLICY = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
export const APPLICATION = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
export const DECISION = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
export const APPEAL = '12121212-1212-4121-8121-121212121212';
export const CONFLICTED = '13131313-1313-4131-8131-131313131313';
export const THIRD = '14141414-1414-4141-8141-141414141414';

export function policyRow(overrides: Record<string, unknown> = {}) {
  return {
    id: POLICY,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    version: 1,
    currency: 'KES',
    budget_minor: 100000n,
    appeal_window_days: 14,
    applications_open_from: new Date('2026-01-01T00:00:00Z'),
    applications_close_at: new Date('2026-12-31T00:00:00Z'),
    ...overrides,
  };
}

/** Application submitted by PREPARER (the applicant) with one conflicted reviewer. */
export function applicationRow(overrides: Record<string, unknown> = {}) {
  return {
    id: APPLICATION,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    policy_id: POLICY,
    student_id: STUDENT,
    submitted_by: PREPARER,
    conflicted_reviewer_ids: [CONFLICTED],
    ...overrides,
  };
}

export function decisionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: DECISION,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    application_id: APPLICATION,
    policy_id: POLICY,
    outcome: 'award',
    award_minor: 50000n,
    currency: 'KES',
    decided_by: APPROVER,
    created_at: new Date('2026-11-01T00:00:00Z'),
    application: applicationRow(),
    policy: { appeal_window_days: 14 },
    intent_id: INTENT,
    request_digest: 'x',
    ...overrides,
  };
}
