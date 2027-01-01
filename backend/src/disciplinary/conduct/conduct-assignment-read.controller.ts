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
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { ActingSchoolCapabilities } from '../../auth/role-grants/acting-school-capability.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import { ProjectResponseOnto } from '../../common/validation/response-projection';
import { ConductAssignmentReadService } from './conduct-assignment-read.service';
import {
  ConductAssignmentPageDto,
  ConductDraftListQueryDto,
  ConductGrantRecordPageDto,
  ConductSafetyMeasurePageDto,
} from './conduct-assignment.dto';
import { ConductSafetyAssignmentListQueryDto } from './conduct-safety-assignment-read.dto';

const readerOf = (req: AuthenticatedRequest) => ({
  tenantId: requireTenantId(req.user?.tenant_id),
  userId: requireActorId(req.user?.sub),
  impersonated: Boolean(req.user.actorSub || req.user.impersonationSessionId),
});

@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiResponse({ status: 403, description: 'No current school-named mandate' })
@Controller('disciplinary/conduct')
@UseGuards(SupabaseGuard)
export class ConductAssignmentReadController {
  constructor(
    private readonly reads: ConductAssignmentReadService,
    private readonly acting: ActingSchoolCapabilities,
  ) {}

  @Get('schools/:organizationId/assignment-drafts')
  @ProjectResponseOnto(ConductAssignmentPageDto)
  @ApiOperation({ summary: 'List drafts waiting for a second person' })
  @ApiResponse({ status: 200, type: ConductAssignmentPageDto })
  drafts(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: ConductDraftListQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.reads.drafts(readerOf(req), organizationId, query);
  }

  @Get('schools/:organizationId/grant-records')
  @ProjectResponseOnto(ConductGrantRecordPageDto)
  @ApiOperation({
    summary: 'List the conduct records a purpose grant may name',
  })
  @ApiResponse({ status: 200, type: ConductGrantRecordPageDto })
  records(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: ConductSafetyAssignmentListQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.reads.records(readerOf(req), organizationId, query);
  }

  @Get('schools/:organizationId/safety-measures')
  @ProjectResponseOnto(ConductSafetyMeasurePageDto)
  @ApiOperation({ summary: 'List the safety measures in force to pick from' })
  @ApiResponse({ status: 200, type: ConductSafetyMeasurePageDto })
  measures(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: ConductSafetyAssignmentListQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.reads.measures(readerOf(req), organizationId, query);
  }

  @Get('schools/:organizationId/measure-responsibilities')
  @ProjectResponseOnto(ConductAssignmentPageDto)
  @ApiOperation({ summary: 'List who is responsible for which measure' })
  @ApiResponse({ status: 200, type: ConductAssignmentPageDto })
  responsibilities(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: ConductSafetyAssignmentListQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.reads.responsibilities(readerOf(req), organizationId, query);
  }

  @Get('my-safety-measures')
  @ProjectResponseOnto(ConductAssignmentPageDto)
  @ApiOperation({
    summary: 'The safety measures the caller is responsible for',
  })
  @ApiResponse({ status: 200, type: ConductAssignmentPageDto })
  async mine(
    @Query() query: ConductSafetyAssignmentListQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const school = await this.acting.requestSchoolId();
    return this.reads.mine(readerOf(req), school, query);
  }
}
