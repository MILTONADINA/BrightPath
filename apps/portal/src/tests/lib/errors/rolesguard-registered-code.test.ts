/**
 * BP-ERROR-CONTRACT-001 (feature 25): RolesGuard now refuses a caller whose
 * role is not allowed with the registered OPERATION.NOT_PERMITTED (403)
 * instead of the unregistered FORBIDDEN status fallback.
 *
 * Every portal classifier that branched on the literal FORBIDDEN code must put
 * the new code in the SAME state it gave FORBIDDEN (the denied state, or the
 * neutral state the module already uses for a 403), so no screen changes.
 */
import { describe, it, expect } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import { toLmsQuizError } from '@/components/assessments/lms-quiz/lmsQuizApi';
import { classifyCustodyError } from '@/components/boarding/custody/custody-request';
import { discussionRefusal } from '@/components/lms/discussion/discussionErrors';
import { describeLmsFailure } from '@/components/lms/topics/lmsDiscussionErrors';
import { classifyAlumniEventOpsError } from '@/lib/api/alumni-event-ops';
import { classifyAuditEvidenceError } from '@/lib/api/auditEvidence-errors';
import { classifyBoardingError } from '@/lib/api/boarding/intent';
import { isDenied as isCommDenied } from '@/lib/api/comm-safety';
import { toTransferFailure } from '@/lib/api/learner-membership/transfers';
import { parseLmsModelError } from '@/lib/api/lmsAssignmentModel-errors';
import { classifyLifecycleError } from '@/lib/api/saas-lifecycle/errors';
import { toTenantIsolationError } from '@/lib/api/tenant-isolation-errors';
import { toCaseworkError } from '@/lib/api/tertiary-attendance-casework-api';
import { classifyTertiaryError } from '@/lib/api/tertiary-attendance-decisions-api';
import { DENIED_CODES as PERSISTENCE_DENIED_CODES } from '@/lib/domain-persistence/envelope';
import { uploadPhaseFromError } from '@/pages/admin/document-upload-status.helpers';
import {
  classifyAdmissionsError,
  isAuthorityRefusal,
} from '@/pages/admissions/components/admissions-errors';
import { classifyClinicalError } from '@/pages/clinical/emergency/clinicalActionShared';
import { classifyWorkLeaveError } from '@/pages/hr/work-leave/assessments/workLeaveErrors';
import { classifyFailure as classifyTenantLifecycleFailure } from '@/pages/platform/tenant-lifecycle/tenant-lifecycle-copy';
import { parsePayrollError } from '@/pages/staff/payroll/payrollErrors';
import { describeRecruitmentError } from '@/pages/staff/recruitment/components/recruitment-error';
import { isGraduationDenied } from '@/pages/tertiary/graduation/graduation-api';

const REGISTERED = 'OPERATION.NOT_PERMITTED';
const LEGACY = 'FORBIDDEN';

const refusal = (code: string) =>
  new AxiosError('fail', '403', undefined, undefined, {
    status: 403,
    statusText: 'Forbidden',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: {
      success: false,
      data: null,
      error: { code, message: 'Insufficient permissions. Required: admin' },
    },
  });

/** The rendered state: the classification with the echoed code removed. */
function stateOf(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stateOf);
  if (typeof value !== 'object' || value === null) return value;
  const out: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value)) {
    if (key === 'code') continue;
    out[key] = stateOf(inner);
  }
  if (value instanceof Error) out.errorKind = (value as { kind?: unknown }).kind;
  return out;
}

type Classifier = (error: unknown) => unknown;

const CLASSIFIERS: ReadonlyArray<readonly [string, Classifier, unknown]> = [
  ['lms quiz publication', (e) => toLmsQuizError(e).kind, 'denied'],
  ['boarding custody', (e) => classifyCustodyError(e).kind, 'denied'],
  ['lms discussion', (e) => discussionRefusal(e).kind, 'denied'],
  ['lms topics (neutral unavailable for 403/404)', (e) => describeLmsFailure(e).kind, 'unavailable'],
  ['alumni event ops', (e) => classifyAlumniEventOpsError(e).kind, 'denied'],
  ['boarding intent', (e) => classifyBoardingError(e).kind, 'denied'],
  ['communication safety', (e) => isCommDenied(e), true],
  ['learner transfers', (e) => toTransferFailure(e).kind, 'denied'],
  ['lms assignment model', (e) => parseLmsModelError(e).kind, 'denied'],
  ['saas lifecycle', (e) => classifyLifecycleError(e).kind, 'denied'],
  ['tenant isolation', (e) => toTenantIsolationError(e).kind, 'DENIED'],
  ['tertiary attendance casework', (e) => toCaseworkError(e).kind, 'denied'],
  ['tertiary attendance decisions', (e) => classifyTertiaryError(e).kind, 'denied'],
  ['document upload', (e) => uploadPhaseFromError(e), 'denied'],
  ['admissions', (e) => classifyAdmissionsError(e).kind, 'denied'],
  ['admissions authority refusal', (e) => isAuthorityRefusal(classifyAdmissionsError(e)), true],
  ['clinical emergency', (e) => classifyClinicalError(e).kind, 'denied'],
  ['work leave', (e) => classifyWorkLeaveError(e).kind, 'denied'],
  ['platform tenant lifecycle', (e) => classifyTenantLifecycleFailure(e, 'lifecycle').kind, 'denied'],
  ['payroll', (e) => parsePayrollError(e).kind, 'denied'],
  ['recruitment', (e) => describeRecruitmentError(e).kind, 'denied'],
  ['tertiary graduation', (e) => isGraduationDenied(e), true],
];

describe('BP-ERROR-CONTRACT-001: a 403 with the registered role-refusal code keeps the existing denied state', () => {
  it.each(CLASSIFIERS)('%s', (_name, classify, expected) => {
    const legacy = classify(refusal(LEGACY));
    const registered = classify(refusal(REGISTERED));
    expect(legacy).toEqual(expected);
    expect(registered).toEqual(expected);
  });

  it.each([
    ['boarding custody', (e: unknown) => classifyCustodyError(e)],
    ['learner transfers', (e: unknown) => toTransferFailure(e)],
    ['tenant isolation', (e: unknown) => toTenantIsolationError(e)],
    ['recruitment', (e: unknown) => describeRecruitmentError(e)],
  ] as const)('%s: the whole classification matches the FORBIDDEN one apart from the code', (_name, classify) => {
    expect(stateOf(classify(refusal(REGISTERED)))).toEqual(stateOf(classify(refusal(LEGACY))));
  });

  it('audit evidence (async, Blob-aware) maps both codes to denied', async () => {
    await expect(classifyAuditEvidenceError(refusal(REGISTERED))).resolves.toMatchObject({ kind: 'denied' });
    await expect(classifyAuditEvidenceError(refusal(LEGACY))).resolves.toMatchObject({ kind: 'denied' });
  });

  it('domain persistence screens list the registered code as a denial', () => {
    expect(PERSISTENCE_DENIED_CODES).toContain(REGISTERED);
    expect(PERSISTENCE_DENIED_CODES).toContain(LEGACY);
  });
});
