import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { UseAlumniContributionGuards } from '../common/capabilities/alumni-contribution-capability.guard';
import {
  ALUMNI_CONTRIBUTION_CAPABILITIES as CAP,
  RequiresAlumniContributionCapability,
} from '../common/capabilities/alumni-contribution.capabilities';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { UNCONFIGURED_ACCEPTANCE_PORTS } from './alumni-contribution-acceptance.helper';
import {
  getContribution,
  listContributions,
} from './alumni-contribution-read.helper';
import {
  AlumniContributionReadDetailDto,
  AlumniContributionReadPageDto,
  AlumniContributionReadQueryDto,
} from './dto/alumni-contribution-read.dto';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL - contribution reads (US-44.1, FR-007).
 *
 * Registered before AlumniController (whose `@Get(':id')` would shadow
 * `/alumni/contributions`) and after AlumniContributionsController (whose
 * static `/alumni/contributions/all` must match before `:id` here).
 */
@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('alumni/contributions')
@UseAlumniContributionGuards()
export class AlumniContributionReadController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequiresAlumniContributionCapability(CAP.READ)
  @ApiOperation({
    summary:
      'Keyset index of contribution records by family, state, alumnus and school-local period (US-44.1, FR-007)',
  })
  @ApiOkResponse({
    description:
      'One page of contribution records, each with its own lifecycle state and five separate instants; no amount, tax or receipt field',
    type: AlumniContributionReadPageDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid filter or page size' })
  list(
    @Query() query: AlumniContributionReadQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return listContributions(
      { prisma: this.prisma, ports: UNCONFIGURED_ACCEPTANCE_PORTS },
      {
        tenantId: requireTenantId(req.user?.tenant_id),
        scope: req.organizationScope,
      },
      query,
    );
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequiresAlumniContributionCapability(CAP.READ)
  @ApiOperation({
    summary:
      'One contribution record with family-specific state and distinct event instants (US-44.1, FR-007)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    description:
      'The record; in-kind records also carry acceptance versions and the evidenced custody completion',
    type: AlumniContributionReadDetailDto,
  })
  @ApiBadRequestResponse({ description: 'The id is not a UUID' })
  @ApiNotFoundResponse({
    description:
      'No such record in the caller tenant and schools (existence in another scope is not disclosed)',
  })
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return getContribution(
      { prisma: this.prisma, ports: UNCONFIGURED_ACCEPTANCE_PORTS },
      {
        tenantId: requireTenantId(req.user?.tenant_id),
        scope: req.organizationScope,
      },
      id,
    );
  }
}
