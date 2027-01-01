import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { LmsGovernedAuthorityService } from './governed-records/lms-governed-authority';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  APPROVER_FAMILIES,
  type ApproverFamily,
} from '../approver-grants/approver-families';
import { NamedApproverService } from '../approver-grants/named-approver.service';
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
 * impersonator), a live school of the request's tenant, inside their scope or
 * holding a stored LMS approver grant there (a grant-only holder has no role
 * row). Each lifecycle still checks the exact family it acts for.
 */
@Injectable()
export class LmsLifecycleScope {
  private readonly logger = new Logger(LmsLifecycleScope.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: NamedApproverService,
  ) {}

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
    if (!school) this.refuse();
    if (scopeCoversOrganization(scope, schoolId))
      return { tenantId, schoolId, personId, scope };
    if (!(await this.holdsLmsGrant(schoolId, personId))) this.refuse();
    return {
      tenantId,
      schoolId,
      personId,
      scope: { tenantWide: false, organizationIds: [schoolId] },
    };
  }

  async governanceReader(
    request: AuthenticatedRequest,
    schoolId: string,
    family: ApproverFamily | null,
  ) {
    const personId = requestGrantPrincipalId(request);
    const actor = await this.resolve(request, schoolId, {
      tenantWide: false,
      organizationIds: [schoolId],
    });
    if (family) {
      if (!(await this.approvers.isNamedApprover(schoolId, family, personId)))
        this.refuse();
    } else if (!(await this.teaches(actor))) this.refuse();
    return actor;
  }

  private teaches({ tenantId, schoolId, personId }: LifecycleActor) {
    return new LmsGovernedAuthorityService(this.approvers).isCurrentStaff(
      this.prisma,
      tenantId,
      schoolId,
      personId,
    );
  }

  async teachingActor(request: AuthenticatedRequest, schoolId: string) {
    const personId = requestGrantPrincipalId(request);
    const tenantId = requestTenantId(request);
    const scope = { tenantWide: false, organizationIds: [schoolId] };
    if (!(await this.teaches({ tenantId, schoolId, personId, scope })))
      throw new ForbiddenException({
        code: 'LMS.GOVERNED.DRAFTER_NOT_AUTHORISED',
      });
    return this.resolve(request, schoolId, scope);
  }

  /** The school is the named material's own (FR-004); the caller names none. */
  async resolveForMaterial(
    request: AuthenticatedRequest,
    materialId: string,
  ): Promise<LifecycleActor> {
    // A support session is refused before anything is read.
    requestGrantPrincipalId(request);
    const material = await this.prisma.course_materials.findFirst({
      where: { id: materialId, tenant_id: requestTenantId(request) },
      select: { organization_id: true },
    });
    if (!material) this.refuse();
    return this.resolve(request, material.organization_id);
  }

  private async holdsLmsGrant(
    schoolId: string,
    personId: string,
  ): Promise<boolean> {
    for (const family of APPROVER_FAMILIES)
      if (
        family.startsWith('lms.') &&
        (await this.approvers.isNamedApprover(schoolId, family, personId))
      )
        return true;
    return false;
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
