import { UnprocessableEntityException } from '@nestjs/common';
import { commError } from '../audiences/comm-lifecycle-errors';
import { isValidTimeZone } from '../cross-cutting/comm-quiet-hours.helper';
import type { DraftCommQuietHoursDto } from './dto/comm-quiet-hours-policy.dto';

export const COMM_QUIET_HOURS_INVALID = 'COMM_QUIET_HOURS_INVALID';

export function refuseInvalidQuietHours(): never {
  throw new UnprocessableEntityException(commError(COMM_QUIET_HOURS_INVALID));
}

/**
 * The school's own values, checked for coherence only: no window, zone or date is
 * defaulted, so anything the worker could not apply is refused here.
 */
export function quietHoursValues(dto: DraftCommQuietHoursDto) {
  const start = dto.start_minute ?? null;
  const end = dto.end_minute ?? null;
  const coherent =
    dto.window_kind === 'daily'
      ? start !== null && end !== null && start !== end
      : start === null && end === null;
  const effectiveFrom = new Date(dto.effective_from);
  const effectiveTo = dto.effective_to ? new Date(dto.effective_to) : null;
  if (
    !coherent ||
    !isValidTimeZone(dto.timezone) ||
    (effectiveTo !== null && effectiveTo <= effectiveFrom)
  ) {
    refuseInvalidQuietHours();
  }
  return {
    channel: dto.channel,
    window_kind: dto.window_kind,
    start_minute: start,
    end_minute: end,
    timezone: dto.timezone,
    effective_from: effectiveFrom,
    effective_to: effectiveTo,
  };
}
