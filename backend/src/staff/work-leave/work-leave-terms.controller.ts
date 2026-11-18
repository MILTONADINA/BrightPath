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

/**
 * Employment relationships, term versions and work schedules (FR-001..FR-003).
 * Authority is a capability resolved inside each operation (role labels grant
 * nothing, so routes use @SkipRoles and remain authenticated). Disabled in
 * FIRST_SCHOOL_PORTAL_V1 through ReleaseAdmissionGuard.
 */
@ApiTags('Staff Work and Leave')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({ description: 'Not found in caller scope' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class WorkLeaveTermsController {
  constructor(private readonly ctx: WorkLeaveDepsProvider) {}

  @Post(':id/employment-relationships')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Record an employment relationship with contract evidence (FR-002)' })
  @ApiConflictResponse({ description: 'Overlapping relationship' })
  @ApiResponse({ status: 201, description: 'Created' })
  recordRelationship(
    @Param('id', ParseUUIDPipe) staffId: string,
    @Body() body: WorkLeaveRecordRelationshipDto,
    @Req() req: Request,
  ) {
    return recordRelationship(this.ctx.deps, actorOf(req), staffId, body);
  }

  @Post(':id/employment-terms')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Append an effective term version under CAS expected_version (FR-001)' })
  @ApiConflictResponse({ description: 'Stale base version or overlapping effective date' })
  @ApiResponse({ status: 201, description: 'Created' })
  changeTerms(
    @Param('id', ParseUUIDPipe) staffId: string,
    @Body() body: WorkLeaveChangeTermsDto,
    @Req() req: Request,
  ) {
    return changeTerms(this.ctx.deps, actorOf(req), staffId, body);
  }

  @Get(':id/employment-terms')
  @ApiOperation({ summary: 'Read term version history (keyset, <= 100)' })
  @ApiOkResponse({ description: 'Term versions', type: WLRes.StaffWorkLeaveTermsPageResponseDto })
  listTerms(
    @Param('id', ParseUUIDPipe) staffId: string,
    @Query() query: WorkLeaveVersionPageQueryDto,
    @Req() req: Request,
  ): Promise<WLRes.StaffWorkLeaveTermsPageResponseDto> {
    return listTerms(this.ctx.deps, actorOf(req), staffId, query);
  }

  @Post(':id/employment-terms/:version/notice-acknowledgements')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Bind employee notice or acceptance to the exact version (FR-001)' })
  @ApiCreatedResponse({ description: 'The recorded acknowledgement', type: WLRes.StaffWorkLeaveNoticeAcknowledgementResponseDto })
  acknowledge(
    @Param('id', ParseUUIDPipe) staffId: string,
    @Param('version', ParseIntPipe) version: number,
    @Body() body: WorkLeaveNoticeAcknowledgementDto,
    @Req() req: Request,
  ): Promise<WLRes.StaffWorkLeaveNoticeAcknowledgementResponseDto> {
    return acknowledgeNotice(this.ctx.deps, actorOf(req), staffId, version, body);
  }

  @Post('schedules')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Draft a work schedule version; planned work only (FR-003)' })
  @ApiConflictResponse({ description: 'Stale base version or overlapping effective date' })
  @ApiResponse({ status: 201, description: 'Created' })
  draftSchedule(@Body() body: WorkLeaveDraftScheduleDto, @Req() req: Request) {
    return draftSchedule(this.ctx.deps, actorOf(req), body);
  }

  @Post('schedules/:id/publish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Publish a schedule version; the prior one stays effective for its dates' })
  @ApiOkResponse({ description: 'The published schedule version', type: WLRes.StaffWorkLeaveScheduleVersionResponseDto })
  publishSchedule(
    @Param('id', ParseUUIDPipe) scheduleId: string,
    @Body() body: WorkLeaveIntentDto,
    @Req() req: Request,
  ): Promise<WLRes.StaffWorkLeaveScheduleVersionResponseDto> {
    return publishSchedule(this.ctx.deps, actorOf(req), scheduleId, body);
  }
}
