import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * Registered payroll error codes for the durable store and the document/export
 * routes (feature 29). Every new code lives in backend/src/common/errors/
 * error-codes.ts (see the staged wiring.md). Messages carry no payroll value,
 * payee data or protected identifier.
 */
export function payrollConcurrentUpdate(): DomainException {
  return new DomainException(
    ErrorCode.PAYROLL_RUN_CONCURRENT_UPDATE,
    'The payroll run changed since it was read; refresh and retry',
  );
}

export function payrollRunPeriodExists(): DomainException {
  return new DomainException(
    ErrorCode.PAYROLL_RUN_PERIOD_EXISTS,
    'A payroll run for this school, period and version already exists',
  );
}

export function payrollIntentConflict(): DomainException {
  return new DomainException(
    ErrorCode.PAYROLL_INTENT_CONFLICT,
    'This intent was already used for a different payroll effect',
  );
}

export function payrollRuleSetVersionConflict(): DomainException {
  return new DomainException(
    ErrorCode.PAYROLL_RULE_SET_VERSION_CONFLICT,
    'A rule set version is immutable; a changed rule set needs a new version',
  );
}

/** Stored content no longer matches its content address: fail before disclosure. */
export function payrollStoreIntegrity(): DomainException {
  return new DomainException(
    ErrorCode.PAYROLL_STORE_INTEGRITY,
    'Stored payroll content failed its integrity check',
  );
}

export function payrollCursorInvalid(): DomainException {
  return new DomainException(
    ErrorCode.PAYROLL_CURSOR_INVALID,
    'The page cursor is not valid',
  );
}

export function payrollIdempotencyKeyRequired(): DomainException {
  return new DomainException(
    ErrorCode.PAYROLL_IDEMPOTENCY_KEY_REQUIRED,
    'An Idempotency-Key header is required for this payroll operation',
  );
}

export function payrollPayslipNotIssuable(): DomainException {
  return new DomainException(
    ErrorCode.PAYROLL_PAYSLIP_NOT_ISSUABLE,
    'Payslips are issued only from a run with a current approval',
  );
}

/** Map a Prisma unique violation on a payroll table to a registered conflict. */
export function mapPayrollUniqueViolation(error: unknown): unknown {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== 'P2002'
  ) {
    return error;
  }
  const target = JSON.stringify(error.meta?.target ?? '');
  if (target.includes('period')) return payrollRunPeriodExists();
  if (target.includes('rule_set')) return payrollRuleSetVersionConflict();
  if (target.includes('revision')) return payrollConcurrentUpdate();
  return payrollIntentConflict();
}
