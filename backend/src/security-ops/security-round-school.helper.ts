/**
 * The school a new guard round is recorded for (feature 33, PROVISIONAL): one
 * of the schools where the guard holds `security.round.record`. With one, it is
 * that school; with several, the guard names it; a school without the grant is
 * refused. Never read from a role label or from the profile alone.
 */
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { CapabilityHoldingClient } from '../auth/role-grants/school-capability-holding.helper';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import { sessionFactorProven } from '../auth/role-grants/session-second-factor';

export const ROUND_RECORD = 'security.round.record';

export function guardRoundSchools(
  db: CapabilityHoldingClient,
  tenantId: string,
  userId: string,
  factorProven = sessionFactorProven(userId),
): Promise<string[]> {
  return schoolsHolding(
    tenantId,
    userId,
    ROUND_RECORD,
    new Date(),
    db,
    factorProven,
  );
}

export async function resolveRoundSchool(
  db: CapabilityHoldingClient,
  tenantId: string,
  userId: string,
  named?: string,
  factorProven?: boolean,
): Promise<string> {
  const schools = await guardRoundSchools(db, tenantId, userId, factorProven);
  const school = named ?? (schools.length === 1 ? schools[0] : undefined);
  if (school && schools.includes(school)) return school;
  throw Object.assign(
    named || schools.length === 0
      ? new ForbiddenException({ code: 'SECURITY_ROUND_SCHOOL_NOT_GRANTED' })
      : new BadRequestException({ code: 'SECURITY_ROUND_SCHOOL_REQUIRED' }),
    { provenNoEffect: true },
  );
}
