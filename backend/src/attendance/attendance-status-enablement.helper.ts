import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * The statuses a policy configuration enables (FR-011). Only these may be recorded
 * as a committed mark or a correction; a configuration without a list enables none.
 */
export function enabledStatusesOf(
  configuration: Prisma.JsonValue | null,
): string[] {
  if (
    !configuration ||
    typeof configuration !== 'object' ||
    Array.isArray(configuration)
  ) {
    return [];
  }
  const statuses = (configuration as Record<string, unknown>).statuses;
  if (!Array.isArray(statuses)) return [];
  return statuses.filter((s): s is string => typeof s === 'string');
}

const STATUS_NOT_ENABLED_MESSAGE =
  'The attendance policy does not enable this status';

/** Refuse a mark whose status the bound policy does not enable, before any write. */
export function assertMarksEnabled(
  configuration: Prisma.JsonValue | null,
  marks: readonly { status: string }[],
): void {
  const enabled = enabledStatusesOf(configuration);
  if (marks.some((m) => !enabled.includes(m.status))) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_STATUS_NOT_ENABLED,
      STATUS_NOT_ENABLED_MESSAGE,
    );
  }
}

/** Map the database status guards' refusal to its coded conflict. */
export function statusEnablementDbRefusal(
  error: unknown,
): DomainException | null {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('attendance.status_not_enabled')) {
    return new DomainException(
      ErrorCode.ATTENDANCE_STATUS_NOT_ENABLED,
      STATUS_NOT_ENABLED_MESSAGE,
    );
  }
  return null;
}
