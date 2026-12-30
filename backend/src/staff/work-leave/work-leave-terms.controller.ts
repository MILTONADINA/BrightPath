import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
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
  acknowledgeNotice,
  changeTerms,
  listTerms,
  recordRelationship,
} from './work-leave-terms.helper';
import { draftSchedule, publishSchedule } from './work-leave-schedule.helper';
import {
  WorkLeaveChangeTermsDto,
  WorkLeaveDraftScheduleDto,
  WorkLeaveIntentDto,
  WorkLeaveNoticeAcknowledgementDto,
  WorkLeaveRecordRelationshipDto,
  WorkLeaveVersionPageQueryDto,
} from './dto/work-leave-terms.dto';
import * as WLRes from './dto/work-leave-route-response.dto';
import * as Docs from './work-leave-terms.controller.swagger';

/**
 * Employment relationships, term versions and work schedules (FR-001..FR-003).
 * Authority is a capability resolved inside each operation (role labels grant
 * nothing, so routes use @SkipRoles and remain authenticated). Disabled in
 * FIRST_SCHOOL_PORTAL_V1 through ReleaseAdmissionGuard.
 */
@ApiTags('Staff Work and Leave')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse(Docs.CONTROLLER_UNAUTHORIZED)
@ApiForbiddenResponse(Docs.CONTROLLER_FORBIDDEN)
@ApiNotFoundResponse(Docs.CONTROLLER_NOT_FOUND)
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class WorkLeaveTermsController {
  constructor(private readonly ctx: WorkLeaveDepsProvider) {}

  @Post(':id/employment-relationships')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation(Docs.RECORD_RELATIONSHIP_OPERATION)
  @ApiConflictResponse(Docs.RECORD_RELATIONSHIP_CONFLICT)
  @ApiResponse(Docs.RECORD_RELATIONSHIP_RESPONSE_201)
  recordRelationship(
    @Param('id', ParseUUIDPipe) staffId: string,
    @Body() body: WorkLeaveRecordRelationshipDto,
    @Req() req: Request,
  ) {
    return recordRelationship(this.ctx.deps, actorOf(req), staffId, body);
  }

  @Post(':id/employment-terms')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation(Docs.CHANGE_TERMS_OPERATION)
  @ApiConflictResponse(Docs.CHANGE_TERMS_CONFLICT)
  @ApiResponse(Docs.CHANGE_TERMS_RESPONSE_201)
  changeTerms(
    @Param('id', ParseUUIDPipe) staffId: string,
    @Body() body: WorkLeaveChangeTermsDto,
    @Req() req: Request,
  ) {
    return changeTerms(this.ctx.deps, actorOf(req), staffId, body);
  }

  @Get(':id/employment-terms')
  @ApiOperation(Docs.LIST_TERMS_OPERATION)
  @ApiOkResponse(Docs.LIST_TERMS_OK)
  listTerms(
    @Param('id', ParseUUIDPipe) staffId: string,
    @Query() query: WorkLeaveVersionPageQueryDto,
    @Req() req: Request,
  ): Promise<WLRes.StaffWorkLeaveTermsPageResponseDto> {
    return listTerms(this.ctx.deps, actorOf(req), staffId, query);
  }

  @Post(':id/employment-terms/:version/notice-acknowledgements')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation(Docs.ACKNOWLEDGE_OPERATION)
  @ApiCreatedResponse(Docs.ACKNOWLEDGE_CREATED)
  acknowledge(
    @Param('id', ParseUUIDPipe) staffId: string,
    @Param('version', ParseIntPipe) version: number,
    @Body() body: WorkLeaveNoticeAcknowledgementDto,
    @Req() req: Request,
  ): Promise<WLRes.StaffWorkLeaveNoticeAcknowledgementResponseDto> {
    return acknowledgeNotice(
      this.ctx.deps,
      actorOf(req),
      staffId,
      version,
      body,
    );
  }

  @Post('schedules')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation(Docs.DRAFT_SCHEDULE_OPERATION)
  @ApiConflictResponse(Docs.DRAFT_SCHEDULE_CONFLICT)
  @ApiResponse(Docs.DRAFT_SCHEDULE_RESPONSE_201)
  draftSchedule(@Body() body: WorkLeaveDraftScheduleDto, @Req() req: Request) {
    return draftSchedule(this.ctx.deps, actorOf(req), body);
  }

  @Post('schedules/:id/publish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation(Docs.PUBLISH_SCHEDULE_OPERATION)
  @ApiOkResponse(Docs.PUBLISH_SCHEDULE_OK)
  publishSchedule(
    @Param('id', ParseUUIDPipe) scheduleId: string,
    @Body() body: WorkLeaveIntentDto,
    @Req() req: Request,
  ): Promise<WLRes.StaffWorkLeaveScheduleVersionResponseDto> {
    return publishSchedule(this.ctx.deps, actorOf(req), scheduleId, body);
  }
}
