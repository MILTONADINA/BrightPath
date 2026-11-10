import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { ContributionIndexQueryDto } from './dto/alumni-contribution-index.dto';
import { listContributionFamilies } from './alumni-contribution-projection.helper';

@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard)
export class AlumniContributionIndexController {
  constructor(private readonly prisma: PrismaService) {}

  @Get(':alumniId/contribution-families')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'List an alumnus contribution families with separate authoritative instants (US-44.1, FR-007)',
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
