import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { BoardingApiController } from './boarding-api-controller.decorator';
import {
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiConflictResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { BoardingExeatService } from './boarding-exeat.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { BOARDING_WELFARE_MANAGE_ROLES } from './boarding-welfare.access';
import {
  AppealLeaveDto,
  CorrectLeaveDto,
} from './dto/boarding-leave-review.dto';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { LeaveRequestResponseDto } from './dto/boarding-leave-response.dto';

/**
 * Leave appeal and correction (BP-BOARDING-LEAVE-APPROVE-001, FR-005). Each
 * writes a new linked decision version; the original decider is refused.
 */
@BoardingApiController()
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingLeaveReviewController {
  constructor(private readonly exeat: BoardingExeatService) {}

  @Post('leave-decisions/:id/appeal')
  @Roles(...BOARDING_WELFARE_MANAGE_ROLES)
  @ApiOperation({
    summary:
      'Appeal a rejected leave decision: a new linked decision version; the original is retained',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: LeaveRequestResponseDto,
    description: 'Appeal recorded; leave pending',
  })
  @ApiConflictResponse({
    description: 'STALE_VERSION, NOT_REVIEWABLE or NO_DECISION_RECORD',
  })
  @ApiForbiddenResponse({ description: 'CONFLICTED_REVIEWER' })
  appealLeaveDecision(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: AppealLeaveDto,
    @Req() req: BoardingRequest,
  ) {
    return this.reviewLeave(id, 'APPEAL', data, req);
  }

  @Post('leave-decisions/:id/correction')
  @Roles(...BOARDING_WELFARE_MANAGE_ROLES)
  @ApiOperation({
    summary:
      'Correct a decided leave: a new linked decision version; the original is retained',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: LeaveRequestResponseDto,
    description: 'Correction recorded; leave pending',
  })
  @ApiConflictResponse({
    description: 'STALE_VERSION, NOT_REVIEWABLE or NO_DECISION_RECORD',
  })
  @ApiForbiddenResponse({ description: 'CONFLICTED_REVIEWER' })
  correctLeaveDecision(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: CorrectLeaveDto,
    @Req() req: BoardingRequest,
  ) {
    return this.reviewLeave(id, 'CORRECTION', data, req);
  }

  private reviewLeave(
    id: string,
    kind: 'APPEAL' | 'CORRECTION',
    data: AppealLeaveDto,
    req: BoardingRequest,
  ) {
    return this.exeat.reviewLeaveDecision(
      {
        id,
        tenantId: requireTenantId(req.user?.tenant_id),
        actorId: requireActorId(req.user?.sub),
        kind,
        reason: data.reason,
        baseVersion: data.base_version,
        intentId: data.intent_id,
      },
      boardingRequestScope(req),
    );
  }
}
