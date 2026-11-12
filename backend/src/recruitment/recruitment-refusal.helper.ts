import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { RECRUITMENT_REFUSAL, type Verdict } from './recruitment-policy.helper';

const CODES: Partial<Record<string, ErrorCode>> = {
  [RECRUITMENT_REFUSAL.POLICY_INCOMPLETE]:
    ErrorCode.RECRUITMENT_POLICY_INCOMPLETE,
  [RECRUITMENT_REFUSAL.POLICY_NOT_DRAFT]:
    ErrorCode.RECRUITMENT_POLICY_NOT_DRAFT,
  [RECRUITMENT_REFUSAL.POLICY_NOT_CONFIGURED]:
    ErrorCode.RECRUITMENT_POLICY_NOT_CONFIGURED,
  [RECRUITMENT_REFUSAL.APPLICATION_FIELD_NOT_PERMITTED]:
    ErrorCode.RECRUITMENT_APPLICATION_FIELD_NOT_PERMITTED,
  [RECRUITMENT_REFUSAL.APPLICATION_FILE_NOT_USABLE]:
    ErrorCode.RECRUITMENT_APPLICATION_FILE_NOT_USABLE,
  [RECRUITMENT_REFUSAL.APPLICATION_VERSION_CONFLICT]:
    ErrorCode.RECRUITMENT_APPLICATION_VERSION_CONFLICT,
  [RECRUITMENT_REFUSAL.APPLICATION_WITHDRAWN]:
    ErrorCode.RECRUITMENT_APPLICATION_WITHDRAWN,
  [RECRUITMENT_REFUSAL.CHECK_BASIS_REQUIRED]:
    ErrorCode.RECRUITMENT_CHECK_BASIS_REQUIRED,
  [RECRUITMENT_REFUSAL.CHECK_STATE_CONFLICT]:
    ErrorCode.RECRUITMENT_CHECK_STATE_CONFLICT,
};

/** A refused policy, application or check verdict becomes its registered, typed error; nothing is written. */
export function recruitmentRefusal(
  verdict: Extract<Verdict, { ok: false }>,
): DomainException {
  return new DomainException(
    CODES[verdict.reason] ?? ErrorCode.OPERATION_NOT_PERMITTED,
    'Recruitment operation refused',
    verdict.detail ? { missing: verdict.detail } : undefined,
  );
}
