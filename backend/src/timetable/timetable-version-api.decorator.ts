import { applyDecorators, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  TIMETABLE_CAPABILITY_CANDIDATE_ROLES,
  TimetableCapabilityGuard,
} from './timetable-capability.guard';

/**
 * Class-level wiring shared by every versioned-timetable controller: authentication,
 * the school-scope guard, then the capability guard (deny by default). The @Roles list
 * only lets RolesGuard build the caller's school scope; authority is the capability.
 */
export const TimetableVersionApi = () =>
  applyDecorators(
    ApiTags('Timetable versions'),
    ApiBearerAuth('supabase-jwt'),
    ApiUnauthorizedResponse({ description: 'Unauthorized' }),
    ApiForbiddenResponse({ description: 'TIMETABLE.CAPABILITY_DENIED' }),
    UseGuards(SupabaseGuard, RolesGuard, TimetableCapabilityGuard),
    Roles(...TIMETABLE_CAPABILITY_CANDIDATE_ROLES),
  );

/**
 * Per-principal rate limit for publish, withdraw and exception recording on the shared
 * PostgresThrottlerStorage `medium` tier (provisional LB-34 value; the global guard
 * meters per verified user, counters shared across instances, fail-closed).
 */
export const TIMETABLE_MUTATION_THROTTLE = {
  medium: {
    limit: Number(process.env.THROTTLE_MEDIUM) || 30,
    ttl: 10_000,
  },
} as const;

export const TimetableMutationThrottle = () =>
  Throttle(TIMETABLE_MUTATION_THROTTLE);
