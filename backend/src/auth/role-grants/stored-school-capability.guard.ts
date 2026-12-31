import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { requestGrantPrincipalId } from '../../common/request-identity';
import { requireTenantId } from '../../common/require-tenant-id';
import { PrismaService } from '../../prisma/prisma.service';
import { requireRequestSnapshot } from '../request-authorization-snapshot.helper';
import type { SchoolCapabilityRequest } from './school-capability.guard';
import { schoolsHolding } from './school-capability-schools.helper';

const KEY = 'storedSchoolCapability';

/** Closed-catalogue capability ids (feature 30 FR-072); any one suffices. */
export const StoredSchoolCapability = (...capabilities: string[]) =>
  SetMetadata(KEY, capabilities);

/** True only when this session's one snapshot proved a second factor. */
export function secondFactorProven(req: {
  user?: { sub?: string | null };
}): boolean {
  try {
    const snapshot = requireRequestSnapshot(req);
    return (
      snapshot.subjectId === req.user?.sub &&
      snapshot.mfa.sessionProven === true
    );
  } catch {
    return false;
  }
}

/**
 * Admits a holder of a declared capability and narrows the request school
 * scope to exactly the schools where it is held. Impersonation is refused and
 * a route with no declared capability admits nobody.
 */
@Injectable()
export class StoredSchoolCapabilityGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const needed =
      this.reflector.get<string[] | undefined>(KEY, context.getHandler()) ?? [];
    const req = context.switchToHttp().getRequest<SchoolCapabilityRequest>();
    const actorId = requestGrantPrincipalId(req);
    const tenantId = requireTenantId(req.user?.tenant_id);
    const proven = secondFactorProven(req);
    const schools = new Set<string>();
    for (const capability of needed) {
      const held = await schoolsHolding(
        tenantId,
        actorId,
        capability,
        new Date(),
        this.prisma,
        proven,
      );
      held.forEach((school) => schools.add(school));
    }
    if (schools.size === 0) {
      throw new ForbiddenException(
        'The capability for this operation is not granted.',
      );
    }
    req.tenantId = tenantId;
    req.organizationScope = {
      tenantWide: false,
      organizationIds: [...schools],
    };
    return true;
  }
}
