import { NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';

/** Closed operation id written to the read and denial audit facts. */
export const CASE_SUMMARY_OPERATION = 'counseling.case.read';

/**
 * The only columns the summary read selects (FR-002, FR-007). There is no note,
 * plan, disclosure, hold, learner or risk column here, so none can be returned.
 */
export const CASE_SUMMARY_SELECT = {
  id: true,
  referral_id: true,
  lifecycle_state: true,
} as const;

/**
 * The refusal requireCaseAccess returns, reproduced for the one case it cannot
 * cover: the row disappearing between the access check and the scoped read. The
 * body is identical so that refusal is indistinguishable from every other one.
 */
export function caseSummaryNotFound(): NotFoundException {
  return new NotFoundException({
    statusCode: 404,
    error: 'Not Found',
    code: ErrorCode.COUNSELING_CASE_NOT_FOUND,
    message: 'Counseling case not found.',
  });
}
