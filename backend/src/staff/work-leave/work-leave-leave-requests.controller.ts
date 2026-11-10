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
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { WorkLeaveDepsProvider, actorOf } from './work-leave-deps.provider';
import {
  appealLeaveRequest,
  cancelLeaveRequest,
  createLeaveRequest,
  listLeaveRequests,
  readLeaveEvidence,
} from './work-leave-leave-request.helper';
import { decideLeave } from './work-leave-leave-decision.helper';
import {
  WorkLeaveCreateLeaveRequestDto,
  WorkLeaveDecisionDto,
  WorkLeaveLeaveAppealDto,
  WorkLeaveLeaveListQueryDto,
  WorkLeaveVersionedIntentDto,
} from './dto/work-leave-leave.dto';

/**
 * Versioned leave requests and the single decision operation (FR-011/FR-012).
 * The legacy /staff/leave/requests routes are left in place until the
 * contract step retires them (see the feature's open questions).
 */
@ApiTags('Staff Work and Leave')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted or separation of duties' })
@ApiNotFoundResponse({ description: 'Not found in caller scope' })
@Controller('staff/leave')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class WorkLeaveLeaveRequestsController {
  constructor(private readonly ctx: WorkLeaveDepsProvider) {}

  @Post('versioned-requests')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Request leave for yourself under the effective policy version' })
  create(@Body() body: WorkLeaveCreateLeaveRequestDto, @Req() req: Request) {
    return createLeaveRequest(this.ctx.deps, actorOf(req), body);
  }

  @Get('versioned-requests')
  @ApiOperation({ summary: 'Keyset list (<= 100); managed scope is category and dates only' })
  list(@Query() query: WorkLeaveLeaveListQueryDto, @Req() req: Request) {
    return listLeaveRequests(this.ctx.deps, actorOf(req), query);
  }

  @Post('versioned-requests/:id/decisions')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Approve, partly approve or reject with reason; ledger entry in one transaction' })
  @ApiConflictResponse({ description: 'Stale version, double decision, insufficient balance or conflicted decider' })
  decide(
    @Param('id', ParseUUIDPipe) requestId: string,
    @Body() body: WorkLeaveDecisionDto,
    @Req() req: Request,
  ) {
    return decideLeave(this.ctx.deps, actorOf(req), requestId, body);
  }

  @Post('versioned-requests/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel (owner or decider); a debit is refunded through the ledger' })
  cancel(
    @Param('id', ParseUUIDPipe) requestId: string,
    @Body() body: WorkLeaveVersionedIntentDto,
    @Req() req: Request,
  ) {
    return cancelLeaveRequest(this.ctx.deps, actorOf(req), requestId, body);
  }

  @Post('versioned-requests/:id/appeals')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Appeal a rejection or partial approval (requester)' })
  appeal(
    @Param('id', ParseUUIDPipe) requestId: string,
    @Body() body: WorkLeaveLeaveAppealDto,
    @Req() req: Request,
  ) {
    return appealLeaveRequest(this.ctx.deps, actorOf(req), requestId, body);
  }

  @Get('versioned-requests/:id/evidence')
  @ApiOperation({ summary: 'Restricted evidence for the designated decider; access is audited' })
  evidence(@Param('id', ParseUUIDPipe) requestId: string, @Req() req: Request) {
    return readLeaveEvidence(this.ctx.deps, actorOf(req), requestId);
  }
}
