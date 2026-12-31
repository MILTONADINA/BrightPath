import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { requireId } from '../approver-grants/approver-grants-ids.helper';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { canonicalSchoolId } from '../auth/canonical-ids.helper';
import type { PrincipalActor } from '../auth/principal-capabilities.guard';
import { PrismaService } from '../prisma/prisma.service';
import type {
  CapabilityCataloguePageDto,
  CapabilityGranteePageDto,
  CapabilityGranteesQueryDto,
  CapabilityListQueryDto,
  NamedCapabilityGrantPageDto,
  NamedCapabilityGrantsQueryDto,
} from './dto/school-capability-reads.dto';
import {
  assertCapabilityReader,
  capabilityCataloguePage,
  capabilityGranteePage,
  namedCapabilityGrantPage,
  type ReadScope,
} from './school-capability-reads.helper';

/**
 * HTTP adapter of the three lists of the named grant screen: who is calling,
 * then the page. Identity comes from the session, never a role claim.
 */
@Injectable()
export class SchoolCapabilityReadsService {
  constructor(private readonly prisma: PrismaService) {}

  private async admit(
    req: AuthenticatedRequest,
    school: string,
  ): Promise<{ actor: PrincipalActor; scope: ReadScope; at: Date }> {
    const user = req.user;
    const tenantId = user?.tenant_id;
    const principalId = user?.sub;
    if (!tenantId || !principalId) {
      new Logger('SchoolCapabilityGrants').warn(
        'capability list denied: no principal',
      );
      throw new ForbiddenException({
        code: 'CAPABILITY_GRANT_ISSUER_REQUIRED',
      });
    }
    const actor: PrincipalActor = {
      tenantId,
      principalId,
      impersonated: Boolean(user.actorSub || user.impersonationSessionId),
      mfaVerified: false,
    };
    const organizationId = requireId(school, canonicalSchoolId);
    const at = await assertCapabilityReader(this.prisma, actor, organizationId);
    return { actor, scope: { tenantId, organizationId }, at };
  }

  async catalogue(
    req: AuthenticatedRequest,
    school: string,
    query: CapabilityListQueryDto,
  ): Promise<CapabilityCataloguePageDto> {
    const { scope } = await this.admit(req, school);
    return capabilityCataloguePage(scope, query);
  }

  async grants(
    req: AuthenticatedRequest,
    school: string,
    query: NamedCapabilityGrantsQueryDto,
  ): Promise<NamedCapabilityGrantPageDto> {
    const { scope, at } = await this.admit(req, school);
    return namedCapabilityGrantPage(this.prisma, scope, query, at);
  }

  async people(
    req: AuthenticatedRequest,
    school: string,
    query: CapabilityGranteesQueryDto,
  ): Promise<CapabilityGranteePageDto> {
    const { actor, scope, at } = await this.admit(req, school);
    return capabilityGranteePage(
      this.prisma,
      scope,
      actor.principalId,
      query,
      at,
    );
  }
}
