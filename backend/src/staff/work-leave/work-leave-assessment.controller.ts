import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiResponse,
  ApiCreatedResponse,
  ApiOkResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { WorkLeaveDepsProvider, actorOf } from './work-leave-deps.provider';
import {
  publishCriteria,
  readAssessment,
  recordAssessment,
} from './work-leave-assessment.helper';
import {
  appealAssessment,
  respondToAssessment,
} from './work-leave-assessment-response.helper';
import {
  WorkLeaveAssessmentAppealDto,
  WorkLeaveAssessmentResponseDto,
  WorkLeavePublishCriteriaDto,
  WorkLeaveRecordAssessmentDto,
} from './dto/work-leave-assessment.dto';
import * as WLRes from './dto/work-leave-route-response.dto';
import * as WLCmd from './dto/work-leave-command-response.dto';

/** Performance and development assessments (FR-013/FR-014). No pay or discipline effect. */
@ApiTags('Staff Work and Leave')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'Capability not granted or separation of duties',
})
@ApiNotFoundResponse({ description: 'Not found in caller scope' })
@Controller('staff/assessments')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class WorkLeaveAssessmentController {
  constructor(private readonly ctx: WorkLeaveDepsProvider) {}

  @Post('criteria')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Publish job-related criteria and permitted source kinds',
  })
  @ApiCreatedResponse({
    description: 'The published criteria version',
    type: WLRes.StaffWorkLeaveCriteriaVersionResponseDto,
  })
  publishCriteria(
    @Body() body: WorkLeavePublishCriteriaDto,
    @Req() req: Request,
  ): Promise<WLRes.StaffWorkLeaveCriteriaVersionResponseDto> {
    return publishCriteria(this.ctx.deps, actorOf(req), body);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Record an assessment, or correct one as a new linked version',
  })
  @ApiConflictResponse({
    description: 'Conflicted assessor, stale criteria or concurrent correction',
  })
  @ApiResponse({
    status: 201,
    type: WLCmd.StaffWorkLeaveAssessmentRecordedDto,
    description: 'Created',
  })
  record(@Body() body: WorkLeaveRecordAssessmentDto, @Req() req: Request) {
    return recordAssessment(this.ctx.deps, actorOf(req), body);
  }

  @Get(':id')
  @ApiOperation({
    summary:
      'Employee or assessor view: versions, permitted sources, responses, appeals',
  })
  @ApiOkResponse({
    description: 'Versions, responses and appeals',
    type: WLRes.StaffWorkLeaveAssessmentViewResponseDto,
  })
  read(
    @Param('id', ParseUUIDPipe) assessmentId: string,
    @Req() req: Request,
  ): Promise<WLRes.StaffWorkLeaveAssessmentViewResponseDto> {
    return readAssessment(this.ctx.deps, actorOf(req), assessmentId);
  }

  @Post(':id/responses')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Employee response or accommodation request on an exact version',
  })
  @ApiCreatedResponse({
    description: 'The stored response',
    type: WLRes.StaffWorkLeaveAssessmentReplyResponseDto,
  })
  respond(
    @Param('id', ParseUUIDPipe) assessmentId: string,
    @Body() body: WorkLeaveAssessmentResponseDto,
    @Req() req: Request,
  ): Promise<WLRes.StaffWorkLeaveAssessmentReplyResponseDto> {
    return respondToAssessment(this.ctx.deps, actorOf(req), assessmentId, body);
  }

  @Post(':id/appeals')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Employee appeal of an exact assessment version' })
  @ApiCreatedResponse({
    description: 'The stored appeal',
    type: WLRes.StaffWorkLeaveAssessmentAppealResponseDto,
  })
  appeal(
    @Param('id', ParseUUIDPipe) assessmentId: string,
    @Body() body: WorkLeaveAssessmentAppealDto,
    @Req() req: Request,
  ): Promise<WLRes.StaffWorkLeaveAssessmentAppealResponseDto> {
    return appealAssessment(this.ctx.deps, actorOf(req), assessmentId, body);
  }
}
