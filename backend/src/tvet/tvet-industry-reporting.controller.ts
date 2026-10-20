import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PlacementsQueryDto } from './dto/tvet.dto';
import {
  TVET_PLACEMENT_READ_ROLES,
  TVET_WORKLOAD_READ_ROLES,
} from './tvet-industry-roles';
import { TvetIndustryFacade } from './tvet-industry.facade';
import {
  tvetOrganizationCaller,
  TvetOrganizationRequest,
} from './tvet-organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';

/** Organization-scoped placement and instructor reporting endpoints. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetIndustryReportingController {
  constructor(private readonly tvetService: TvetIndustryFacade) {}

  @Get('placements')
  @Roles(...TVET_PLACEMENT_READ_ROLES)
  @ApiOperation({ summary: 'List industrial-attachment placements' })
  getPlacements(@Req() req: Request, @Query() query: PlacementsQueryDto) {
    return this.tvetService.getPlacements(
      requireTenantId(req.user?.tenant_id),
      query.status,
      query,
      tvetOrganizationCaller(req as Request & TvetOrganizationRequest),
    );
  }

  @Get('instructors/workload')
  @Roles(...TVET_WORKLOAD_READ_ROLES)
  @ApiOperation({ summary: 'Instructor workload by assigned units and hours' })
  getInstructorWorkload(@Req() req: Request) {
    return this.tvetService.getInstructorWorkload(
      requireTenantId(req.user?.tenant_id),
    );
  }
}
