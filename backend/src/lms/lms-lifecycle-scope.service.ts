import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  resolveActorOrganizationScope,
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';

export interface LifecycleActor {
  tenantId: string;
  schoolId: string;
  personId: string;
  scope: ActorOrganizationScope;
}

/**
 * The one entry check for the LMS lifecycle routes: a real person (never an
 * impersonator), a live school of the request's tenant, inside their scope.
 * A school-named grant or a route role is checked by the lifecycle itself.
 */
@Injectable()
export class LmsLifecycleScope {
  private readonly logger = new Logger(LmsLifecycleScope.name);

  constructor(private readonly prisma: PrismaService) {}

  async resolve(
    request: AuthenticatedRequest,
    schoolId: string,
    roleScope?: ActorOrganizationScope,
  ): Promise<LifecycleActor> {
    const personId = requestGrantPrincipalId(request);
    const tenantId = requestTenantId(request);
    const scope =
      roleScope ??
      (await resolveActorOrganizationScope(this.prisma, tenantId, personId));
    const school = await this.prisma.organizations.findFirst({
      where: {
        id: schoolId,
        tenant_id: tenantId,
        type: 'school',
        is_active: true,
        archived_at: null,
      },
      select: { id: true },
    });
    if (!school || !scopeCoversOrganization(scope, schoolId)) this.refuse();
    return { tenantId, schoolId, personId, scope };
  }

  /** A named drafter must be a live person of the same tenant. */
  async requirePerson(tenantId: string, personId: string): Promise<void> {
    const person = await this.prisma.profiles.findFirst({
      where: {
        tenant_id: tenantId,
        id: personId,
        status: 'active',
        archived_at: null,
      },
      select: { id: true },
    });
    if (!person) this.refuse();
  }

  private refuse(): never {
    this.logger.warn('lms_lifecycle_scope_denied');
    throw new NotFoundException();
  }
}
