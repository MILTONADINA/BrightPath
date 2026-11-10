import {
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { INDICATOR_PAGE_MAX } from './participation-indicator.helper';
import type { AnalyticsFieldDenialCounter } from './lms-analytics-policy-guard.helper';
import { INDICATOR_VALUE_ALLOWLIST } from './lms-analytics-recognition.helper';

export const INDICATOR_REQUEST_SURFACE = 'participation.indicators.request';

interface IndicatorQueryShape {
  from: Date;
  to: Date;
  limit: number;
  /** Fields the caller asked the response to include (e.g. from ?fields=). */
  requestedFields?: readonly string[];
}

/**
 * Validates an indicator read request before any read (FR-001, FR-004,
 * US-63.1). A request that asks for a field outside the allowlist, such as a
 * quality score or a rank, is refused and counted under analytics_field_denied;
 * the page size and window are checked here too.
 */
export function assertIndicatorQuery(
  query: IndicatorQueryShape,
  counter: AnalyticsFieldDenialCounter,
): void {
  const denied = (query.requestedFields ?? []).filter(
    (field) => !INDICATOR_VALUE_ALLOWLIST.includes(field),
  );
  if (denied.length > 0) {
    counter.record(INDICATOR_REQUEST_SURFACE, denied);
    throw new UnprocessableEntityException({
      code: 'ANALYTICS.FIELD.DENIED',
      surface: INDICATOR_REQUEST_SURFACE,
    });
  }
  if (query.limit < 1 || query.limit > INDICATOR_PAGE_MAX) {
    throw new BadRequestException({ code: 'ANALYTICS.PAGE.LIMIT_INVALID' });
  }
  if (query.to <= query.from) {
    throw new BadRequestException({ code: 'ANALYTICS.WINDOW.INVALID' });
  }
}
