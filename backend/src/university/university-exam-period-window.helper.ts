/**
 * FR-003 window and publication rules for tertiary exam periods. Pure
 * functions: the registration window is a half-open instant interval whose
 * boundary inclusion is stored on the period row (never implied).
 */
import { BadRequestException, ConflictException } from '@nestjs/common';

export interface ExamPeriodWindowRow {
  status: string;
  window_opens_at: Date | null;
  window_closes_at: Date | null;
  window_start_inclusive: boolean;
  window_end_inclusive: boolean;
}

/** Reject an empty or inverted window (closes must be strictly after opens). */
export function assertWindowOrdered(
  opens: Date | null | undefined,
  closes: Date | null | undefined,
): void {
  if (opens && closes && opens.getTime() >= closes.getTime()) {
    throw new BadRequestException(
      'window_closes_at must be after window_opens_at',
    );
  }
}

/** Publication needs a complete window; a draft without one is refused. */
export function assertPublishable(period: ExamPeriodWindowRow): void {
  if (!period.window_opens_at || !period.window_closes_at) {
    throw new ConflictException(
      'Exam period needs a registration window before publication',
    );
  }
}

/**
 * Refuse registration unless the period is published and `now` lies inside
 * its window under the stored boundary policy. Default: [opens, closes).
 */
export function assertRegistrationWindowOpen(
  period: ExamPeriodWindowRow,
  now: Date,
): void {
  if (period.status !== 'published') {
    throw new ConflictException('Exam period is not open for registration');
  }
  if (!period.window_opens_at || !period.window_closes_at) {
    throw new ConflictException('Exam period has no registration window');
  }
  const t = now.getTime();
  const opens = period.window_opens_at.getTime();
  const closes = period.window_closes_at.getTime();
  const afterStart = period.window_start_inclusive ? t >= opens : t > opens;
  const beforeEnd = period.window_end_inclusive ? t <= closes : t < closes;
  if (!afterStart || !beforeEnd) {
    throw new ConflictException(
      'Registration is outside the exam period window',
    );
  }
}
