import {
  BadRequestException,
  Injectable,
  type PipeTransform,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { UserRole } from '../../auth/roles.decorator';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import {
  tvetOrganizationCaller,
  type TvetOrganizationRequest,
} from '../tvet-organization-scope.helper';
import type { TvetCompetencyActor } from './tvet-competency-scope';

/**
 * Route-level role gate for feature-91 routes. It is necessary but never
 * sufficient: every handler also checks a deny-by-default capability grant.
 */
export const TVET_COMPETENCY_ROUTE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TVET_PRINCIPAL,
  UserRole.TVET_DEPUTY,
  UserRole.TVET_REGISTRAR,
  UserRole.HOD_TVET,
  UserRole.TEACHER,
  UserRole.INSTRUCTOR,
] as const;

export function tvetCompetencyRequest(req: AuthenticatedRequest): {
  tenantId: string;
  actor: TvetCompetencyActor;
} {
  const roles = (req.authorizedRoles ?? req.userRoles ?? []) as string[];
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actor: {
      userId: requireActorId(req.user?.sub),
      roles,
      scope: tvetOrganizationCaller(
        req as AuthenticatedRequest & TvetOrganizationRequest,
      ).organizationScope,
    },
  };
}

/** Unit keys are stable catalogue keys, not free text. */
export function parseTvetUnitKey(unitKey: string): string {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(unitKey)) {
    throw new BadRequestException('Invalid unit key');
  }
  return unitKey;
}

/** The same rule at the route boundary. */
@Injectable()
export class TvetUnitKeyPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    return parseTvetUnitKey(value);
  }
}
