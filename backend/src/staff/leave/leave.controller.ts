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
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { HrPrototypeContained } from '../hr-prototype-containment.guard';
import { WorkLeaveDepsProvider, actorOf } from '../work-leave/work-leave-deps.provider';
import {
  cancelLeaveRequest,
  createLeaveRequest,
  listLeaveRequests,
} from '../work-leave/work-leave-leave-request.helper';
import { decideLeave } from '../work-leave/work-leave-leave-decision.helper';
import { readLedgerBalance } from '../work-leave/work-leave-leave-policy.helper';
import {
  WorkLeaveCreateLeaveRequestDto,
  WorkLeaveDecisionDto,
  WorkLeaveLeaveListQueryDto,
  WorkLeaveVersionedIntentDto,
} from '../work-leave/dto/work-leave-leave.dto';
import {
  WorkLeaveLeaveBalanceViewDto,
  WorkLeaveLeaveDecisionViewDto,
  WorkLeaveLeaveRequestPageDto,
  WorkLeaveLeaveRequestViewDto,
} from '../work-leave/dto/work-leave-leave-response.dto';

/**
 * FR-011 / FR-012 / US-43.7: the /staff/leave routes, re-pointed onto the
 * policy-versioned leave model. No role label grants authority here (the
 * former @Roles(ADMIN/PRINCIPAL/HOD) gates are gone): self-service derives the
 * caller's staff row from the principal, and every managed operation asks the
 * deny-by-default grant port for a capability in the record's leaf school.
 * The separate approve, reject and deny routes are merged into the single
 * /decisions operation; no route writes or returns supporting_document_url,
 * and unknown body fields (supporting_document_url, leave_days_default) are
 * rejected with 400 by the global forbidNonWhitelisted pipe.
 */
@ApiTags('Staff Leave')
@ApiBearerAuth('supabase-jwt')
@ApiBadRequestResponse({ description: 'Validation failed or unknown field' })
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted or separation of duties' })
@ApiNotFoundResponse({ description: 'Not found in caller scope' })
@Controller('staff/leave')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class LeaveController {
  constructor(private readonly ctx: WorkLeaveDepsProvider) {}

  @Post('requests')
  @HrPrototypeContained('staff.leave.request.create')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Request leave for yourself under the effective signed policy version' })
  @ApiCreatedResponse({ type: WorkLeaveLeaveRequestViewDto })
  @ApiConflictResponse({ description: 'No signed policy version or leave type (no defaults)' })
  createRequest(@Body() body: WorkLeaveCreateLeaveRequestDto, @Req() req: Request) {
    return createLeaveRequest(this.ctx.deps, actorOf(req), body);
  }

  @Get('requests')
  @HrPrototypeContained('staff.leave.request.list')
  @ApiOperation({ summary: 'Keyset list (<= 100); managed scope is category and dates only' })
  @ApiOkResponse({ type: WorkLeaveLeaveRequestPageDto })
  findAll(@Query() query: WorkLeaveLeaveListQueryDto, @Req() req: Request) {
    return listLeaveRequests(this.ctx.deps, actorOf(req), query);
  }

  @Post('requests/:id/decisions')
  @HrPrototypeContained('staff.leave.request.decide')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Approve, partly approve or reject with reason; ledger entry in one transaction' })
  @ApiCreatedResponse({ type: WorkLeaveLeaveDecisionViewDto })
  @ApiConflictResponse({ description: 'Stale version, double decision, insufficient balance or conflicted decider' })
  decide(
    @Param('id', ParseUUIDPipe) requestId: string,
    @Body() body: WorkLeaveDecisionDto,
    @Req() req: Request,
  ) {
    return decideLeave(this.ctx.deps, actorOf(req), requestId, body);
  }

  @Post('requests/:id/cancel')
  @HrPrototypeContained('staff.leave.request.cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel (owner or decider); a debit is refunded through the ledger' })
  @ApiOkResponse({ type: WorkLeaveLeaveRequestViewDto })
  @ApiConflictResponse({ description: 'Stale version or state not cancellable' })
  cancel(
    @Param('id', ParseUUIDPipe) requestId: string,
    @Body() body: WorkLeaveVersionedIntentDto,
    @Req() req: Request,
  ) {
    return cancelLeaveRequest(this.ctx.deps, actorOf(req), requestId, body);
  }

  @Get('balance/:staffId')
  @HrPrototypeContained('staff.leave.balance.read')
  @ApiOperation({ summary: 'Exact balance per leave type as the ledger SUM (self or employment.leave.read)' })
  @ApiOkResponse({ type: WorkLeaveLeaveBalanceViewDto })
  getBalance(@Param('staffId', ParseUUIDPipe) staffId: string, @Req() req: Request) {
    return readLedgerBalance(this.ctx.deps, actorOf(req), staffId);
  }
}
