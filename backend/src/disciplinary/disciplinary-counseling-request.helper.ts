import { BadRequestException } from '@nestjs/common';
import { toValidDate } from '../common/date-query.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  type DisciplineActor,
  disciplineActorOf,
} from './disciplinary-sanction-update.helper';

/**
 * Request-shaping helpers for DisciplinaryCounselingController. Extracted to
 * keep that file under the 150-line controller cap; the route decorators,
 * guards and DTOs stay in the controller (they are its contract).
 */

/**
 * Validate + normalise the disciplinary-stats date range. A half-open range
 * (only one bound supplied) is rejected with a 400 rather than being silently
 * widened to "all time", which made the returned stats look like the caller's
 * requested window.
 */
export function resolveStatsDateRange(
  fromDate?: string,
  toDate?: string,
): { from: Date; to: Date } | undefined {
  const from = toValidDate(fromDate, 'fromDate');
  const to = toValidDate(toDate, 'toDate');
  if ((from && !to) || (!from && to)) {
    throw new BadRequestException(
      'fromDate and toDate must be provided together',
    );
  }
  return from && to ? { from, to } : undefined;
}

/**
 * The verified caller of a legacy counseling route (feature 10 FR-007): the
 * actor from the verified JWT and the school scope CounselingCapabilityGuard
 * set from the schools where the declared counseling capability is held. No
 * role-derived scope is read.
 */
export interface CounselingCaller {
  actor: DisciplineActor;
  scope: ActorOrganizationScope | undefined;
}

export function counselingCallerOf(req: {
  user?: { tenant_id?: string | null; sub?: string | null };
  organizationScope?: ActorOrganizationScope;
}): CounselingCaller {
  return { actor: disciplineActorOf(req), scope: req.organizationScope };
}

/** The list filters of GET /disciplinary/counseling (dates validated, 400). */
export function sessionListFilters(query: {
  studentId?: string;
  counselorId?: string;
  type?: string;
  fromDate?: string;
  toDate?: string;
}) {
  return {
    studentId: query.studentId,
    counselorId: query.counselorId,
    type: query.type,
    fromDate: toValidDate(query.fromDate, 'fromDate'),
    toDate: toValidDate(query.toDate, 'toDate'),
  };
}
