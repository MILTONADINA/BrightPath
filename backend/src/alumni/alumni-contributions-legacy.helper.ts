import { applyDecorators, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import type { PrismaService } from '../prisma/prisma.service';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AlumniContributionCapabilityGuard } from '../common/capabilities/alumni-contribution-capability.guard';
import {
  ALUMNI_CONTRIBUTION_CAPABILITIES as CAP,
  RequiresAlumniContributionCapability,
} from '../common/capabilities/alumni-contribution.capabilities';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { UNCONFIGURED_ACCEPTANCE_PORTS } from './alumni-contribution-acceptance.helper';
import { listContributions } from './alumni-contribution-read.helper';
import {
  AlumniContributionReadPageDto,
  type AlumniContributionReadQueryDto,
} from './dto/alumni-contribution-read.dto';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL FR-005 - deprecated legacy contribution routes.
 *
 * GET /alumni/donations and GET /alumni/contributions/all are re-pointed to the
 * contribution index (listContributions), which has no amount, receipt or tax
 * field. POST /alumni/donations/:donationId/thank-you belongs to feature 48
 * (acknowledgment); here it answers 422 with a stable code and writes nothing.
 */

export function legacyContributionList(
  prisma: PrismaService,
  req: RoleScopedRequest,
  query: AlumniContributionReadQueryDto,
) {
  return listContributions(
    { prisma, ports: UNCONFIGURED_ACCEPTANCE_PORTS },
    {
      tenantId: requireTenantId(req.user?.tenant_id),
      scope: req.organizationScope,
    },
    query,
  );
}

export function refuseLegacyAcknowledgment(req: RoleScopedRequest): never {
  requireTenantId(req.user?.tenant_id);
  throw new DomainException(
    ErrorCode.ALUMNI_CONTRIBUTION_ACKNOWLEDGMENT_MOVED,
    'Contribution acknowledgment is not an alumni contribution operation; nothing was recorded',
  );
}

/**
 * Deprecated legacy read: staff role gate, the enforcing READ capability
 * (deny by default, OWNER-GRANT-001), and the Swagger deprecation marker.
 */
export const DeprecatedContributionRead = (
  summary: string,
  okResponse: Parameters<typeof ApiOkResponse>[0] = {
    description: 'One contribution index page; no amount, receipt or tax field',
    type: AlumniContributionReadPageDto,
  },
) =>
  applyDecorators(
    Roles(UserRole.ADMIN, UserRole.PRINCIPAL),
    UseGuards(AlumniContributionCapabilityGuard),
    RequiresAlumniContributionCapability(CAP.READ),
    ApiOperation({ summary: `DEPRECATED: ${summary}`, deprecated: true }),
    ApiOkResponse(okResponse),
  );
