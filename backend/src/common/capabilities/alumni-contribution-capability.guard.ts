import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  ALUMNI_CONTRIBUTION_CAPABILITY_METADATA,
  alumniContributionCapabilityGranted,
} from './alumni-contribution.capabilities';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL - enforcing operation-capability guard
 * (features/feature-44-alumni-contribution-model.md, Data Ownership:
 * "Reading, offering, accepting, valuing, allocating and acknowledging each
 * require their own operation capability").
 *
 * Runs after SupabaseGuard and RolesGuard. A route must name its capability
 * with @RequiresAlumniContributionCapability; a route that names none is
 * refused (fail closed, never an implicit wildcard). The capability is granted
 * only through alumniContributionCapabilityGranted with the principal's grant
 * keys. No grant-key source exists and the grant table is empty because the
 * owner grant decision (OWNER-GRANT-001) is not made, so every request is
 * refused with 403 until that decision lands. Role labels never grant.
 */

/**
 * The principal's capability grant keys. OWNER-GRANT-001 has not decided what
 * a grant key is (principal id, relationship, school role binding), so no
 * source is read and the answer is "no keys" (deny by default).
 */
export function alumniContributionPrincipalGrantKeys(
  _request: unknown,
): readonly string[] | undefined {
  return undefined;
}

@Injectable()
export class AlumniContributionCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(AlumniContributionCapabilityGuard.name);

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const capability = this.reflector.getAllAndOverride<string | undefined>(
      ALUMNI_CONTRIBUTION_CAPABILITY_METADATA,
      [context.getHandler(), context.getClass()],
    );
    const request: unknown = context.switchToHttp().getRequest();
    if (
      capability &&
      alumniContributionCapabilityGranted(
        capability,
        alumniContributionPrincipalGrantKeys(request),
      )
    ) {
      return true;
    }
    // Denial signal: the capability name only, no principal or record id.
    this.logger.warn(
      JSON.stringify({
        signal: 'alumni_contribution_capability_denied',
        capability: capability ?? null,
      }),
    );
    throw new DomainException(
      ErrorCode.ALUMNI_CONTRIBUTION_CAPABILITY_DENIED,
      'The alumni contribution operation capability is not granted',
    );
  }
}

/**
 * Guard stack for every contribution controller: authentication, the existing
 * role gate (presentation-level staff check), then the enforcing capability.
 */
export const UseAlumniContributionGuards = () =>
  UseGuards(SupabaseGuard, RolesGuard, AlumniContributionCapabilityGuard);
