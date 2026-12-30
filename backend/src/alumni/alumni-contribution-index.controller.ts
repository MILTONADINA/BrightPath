import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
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
import { ContributionIndexQueryDto } from './dto/alumni-contribution-index.dto';
import { AlumniContributionFamilyIndexPageDto } from './dto/alumni-contribution-response.dto';
import { listContributionFamilies } from './alumni-contribution-projection.helper';

@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('alumni')
@UseAlumniContributionGuards()
export class AlumniContributionIndexController {
  constructor(private readonly prisma: PrismaService) {}

  @Get(':alumniId/contribution-families')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequiresAlumniContributionCapability(CAP.READ)
  @ApiOperation({
    summary:
      'List an alumnus contribution families with separate authoritative instants (US-44.1, FR-007)',
  })
  @ApiOkResponse({
    type: AlumniContributionFamilyIndexPageDto,
    description:
      'The alumnus contribution families with separate instants; no amount, tax or receipt field',
  })
  list(
    @Param('alumniId', ParseUUIDPipe) alumniId: string,
    @Query() query: ContributionIndexQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return listContributionFamilies(
      { prisma: this.prisma },
      {
        tenantId: requireTenantId(req.user?.tenant_id),
        scope: req.organizationScope,
      },
      alumniId,
      query,
    );
  }
}
