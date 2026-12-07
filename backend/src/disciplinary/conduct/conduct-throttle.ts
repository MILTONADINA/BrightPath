import type { Response } from 'express';
import { ThrottlerException } from '@nestjs/throttler';
import { PrismaService } from '../../prisma/prisma.service';
import { RateLimitService } from '../../cache/rate-limit.service';
import { findIntakeLearnerInActorSchool } from './conduct-intake-scope.helper';

/**
 * Feature 60 API Requirements: conduct routes carry a dedicated, stricter
 * throttle class on top of the AppThrottlerGuard per-user defaults
 * (short 5/1 s, medium 30/10 s, long 120/60 s; provisional until LB-34).
 *
 * Each constant is an `@Throttle()` option object. It overrides only the
 * shared `long` (60 s) tier, so the counters stay on the shared
 * PostgresThrottlerStorage (one counter across every serverless instance,
 * fail-closed on a counter-store fault) and the tracker stays the
 * authenticated principal (AppThrottlerGuard.getTracker). A throttled call is
 * a 429 with Retry-After and creates no effect.
 *
 * Sibling controllers import these exact names; do not rename them.
 */

/** Report intake: 10 per 60 s per principal (POST /disciplinary/allegations). */
export const CONDUCT_INTAKE_THROTTLE = {
  long: { limit: 10, ttl: 60_000 },
};

/** Every other conduct mutation: 30 per 60 s per principal. */
export const CONDUCT_MUTATION_THROTTLE = {
  long: { limit: 30, ttl: 60_000 },
};

/** Conduct reads: 60 per 60 s per principal. */
export const CONDUCT_READ_THROTTLE = {
  long: { limit: 60, ttl: 60_000 },
};

const SCHOOL_INTAKE_LIMIT = 200;
const SCHOOL_INTAKE_WINDOW_SECONDS = 24 * 60 * 60;

/**
 * Report intake: 200 per 24 h per SCHOOL. The principal tracker of the
 * throttler cannot key on a school, so this budget is metered on the same
 * Postgres-native fixed-window counter (RateLimitService, `rate_limit` table,
 * fail-closed 503 on a store fault). The school is derived server-side from
 * the student row (tenant AND the caller's school leaf predicated, AZ-037);
 * an unknown, foreign-tenant or foreign-school student consumes
 * no budget and is left to the intake service's uniform 404, so the budget is
 * never an existence oracle. Over budget: 429 with Retry-After, no effect.
 */
export async function assertConductSchoolIntakeBudget(
  prisma: PrismaService,
  rateLimit: RateLimitService,
  res: Pick<Response, 'setHeader'> | undefined,
  tenantId: string,
  actorId: string,
  studentId: string,
): Promise<void> {
  const student = await findIntakeLearnerInActorSchool(
    prisma,
    tenantId,
    actorId,
    studentId,
  );
  if (!student) return;
  const result = await rateLimit.check(
    `conduct-intake:${tenantId}:${student.organization_id}`,
    SCHOOL_INTAKE_LIMIT,
    SCHOOL_INTAKE_WINDOW_SECONDS,
  );
  if (result.allowed) return;
  const nowSec = Math.floor(Date.now() / 1000);
  const retryAfter =
    SCHOOL_INTAKE_WINDOW_SECONDS - (nowSec % SCHOOL_INTAKE_WINDOW_SECONDS);
  res?.setHeader('Retry-After', String(retryAfter));
  throw new ThrottlerException('Conduct intake limit reached for this school');
}
