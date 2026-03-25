import { HttpException } from '@nestjs/common';
import { ErrorCode, ERROR_STATUS_MAP } from './error-codes';

/**
 * Domain-specific exception (Batch 1.3)
 *
 * Usage in controllers/services:
 *   throw new DomainException(ErrorCode.ATTENDANCE_ALREADY_EXISTS, 'Attendance for this class and date already recorded');
 *   throw new DomainException(ErrorCode.GRADE_LOCKED, 'Cannot modify grades — assessment is locked', { assessmentId });
 */
export class DomainException extends HttpException {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    const status = ERROR_STATUS_MAP[code] || 500;
    super(
      {
        code,
        message,
        details: details || null,
      },
      status,
    );
  }
}
