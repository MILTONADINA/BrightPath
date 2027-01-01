import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ResearchSupervisorStepUpGuard } from './research-supervisor-step-up.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  RecordSupervisorQualificationDto,
  EndSupervisionDto,
  SupervisorChoicesQuery,
  SupervisorChoicesView,
  SupervisorQualificationListView,
  SupervisorQualificationView,
} from './dto/university-research-supervisor-records.dto';
import { researchAuthorityContext } from './research-impersonation.helper';
import { SUPERVISOR_QUALIFICATION_MANAGE } from './research-staff-records.capabilities';
import { UniversityResearchQualificationsService } from './university-research-qualifications.service';

/**
 * Feature 77 FR-033. No route declares a role: the only door is the stored
 * school grant (feature 30 FR-072c).
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchQualificationsController {
  constructor(
    private readonly service: UniversityResearchQualificationsService,
  ) {}

  @AdmitsSchoolGrant(SUPERVISOR_QUALIFICATION_MANAGE)
  @Get('supervisor-choices')
  @ApiOperation({
    summary: 'School supervisor, conflict and qualification choices',
  })
  @ProjectedResponse(SupervisorChoicesView)
  choices(
    @Query() query: SupervisorChoicesQuery,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.choices(researchAuthorityContext(req), query);
  }

  @AdmitsSchoolGrant(SUPERVISOR_QUALIFICATION_MANAGE)
  @Post('staff/:staffId/qualifications')
  @ApiOperation({ summary: 'Record a supervisor qualification' })
  @ApiParam({ name: 'staffId', format: 'uuid' })
  @ProjectedResponse(SupervisorQualificationView, {
    created: true,
    description: '',
  })
  @ApiResponse({ status: 400, description: 'Invalid code or window' })
  @ApiResponse({ status: 403, description: 'No school grant' })
  @ApiResponse({ status: 404, description: 'Staff member not found' })
  @ApiResponse({
    status: 409,
    description:
      'RESEARCH.CONFLICT.OF_INTEREST, RESEARCH.INTENT.CONFLICT, RESEARCH.CAPACITY.EXCEEDED',
  })
  record(
    @Param('staffId', ParseUUIDPipe) staffId: string,
    @Body() dto: RecordSupervisorQualificationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.record(researchAuthorityContext(req), staffId, dto);
  }

  @AdmitsSchoolGrant(SUPERVISOR_QUALIFICATION_MANAGE)
  @UseGuards(ResearchSupervisorStepUpGuard)
  @Post('staff/:staffId/qualifications/:qualificationId/end')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'End a supervisor qualification now' })
  @ApiParam({ name: 'staffId', format: 'uuid' })
  @ApiParam({ name: 'qualificationId', format: 'uuid' })
  @ProjectedResponse(SupervisorQualificationView, { description: '' })
  @ApiResponse({ status: 403, description: 'No school grant' })
  @ApiResponse({ status: 404, description: 'Not found' })
  end(
    @Param('staffId', ParseUUIDPipe) staffId: string,
    @Body() body: EndSupervisionDto,
    @Param('qualificationId', ParseUUIDPipe) qualificationId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.end(
      researchAuthorityContext(req),
      staffId,
      qualificationId,
      body.reason,
    );
  }

  @AdmitsSchoolGrant(SUPERVISOR_QUALIFICATION_MANAGE)
  @UseGuards(ResearchSupervisorStepUpGuard)
  @Post('staff/:staffId/qualifications/:qualificationId/approve')
  @ApiOperation({ summary: 'Approve a different holder’s qualification draft' })
  @ProjectedResponse(SupervisorQualificationView, {
    created: true,
    description: 'Approved qualification',
  })
  approve(
    @Param('staffId', ParseUUIDPipe) staffId: string,
    @Param('qualificationId', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.approve(researchAuthorityContext(req), staffId, id);
  }

  @AdmitsSchoolGrant(SUPERVISOR_QUALIFICATION_MANAGE)
  @Get('staff/:staffId/qualifications')
  @ApiOperation({
    summary: 'Qualifications of one staff record (at most 100)',
  })
  @ApiParam({ name: 'staffId', format: 'uuid' })
  @ProjectedResponse(SupervisorQualificationListView, { description: '' })
  @ApiResponse({ status: 403, description: 'No school grant' })
  @ApiResponse({ status: 404, description: 'Staff member not found' })
  list(
    @Param('staffId', ParseUUIDPipe) staffId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.list(researchAuthorityContext(req), staffId);
  }
}
