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
import {
  WorkLeaveDepsProvider,
  actorOf,
} from '../work-leave/work-leave-deps.provider';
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
import { refusalWroteNothing } from '../work-leave/work-leave-no-effect.helper';
import {
  decisionReplayView,
  ownRequestReplayView,
} from '../work-leave/work-leave-replay.helper';
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import * as Docs from './leave.controller.swagger';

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
@ApiBadRequestResponse(Docs.CONTROLLER_BAD_REQUEST)
@ApiUnauthorizedResponse(Docs.CONTROLLER_UNAUTHORIZED)
@ApiForbiddenResponse(Docs.CONTROLLER_FORBIDDEN)
@ApiNotFoundResponse(Docs.CONTROLLER_NOT_FOUND)
@Controller('staff/leave')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class LeaveController {
  constructor(private readonly ctx: WorkLeaveDepsProvider) {}

  @Post('requests')
  @HrPrototypeContained('staff.leave.request.create')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation(Docs.CREATE_REQUEST_OPERATION)
  @ApiCreatedResponse(Docs.CREATE_REQUEST_CREATED)
  @ApiConflictResponse(Docs.CREATE_REQUEST_CONFLICT)
  @ReplayedThrough(ownRequestReplayView)
  createRequest(
    @Body() body: WorkLeaveCreateLeaveRequestDto,
    @Req() req: Request,
  ) {
    const actor = actorOf(req);
    return refusalWroteNothing(() =>
      createLeaveRequest(this.ctx.deps, actor, body),
    );
  }

  @Get('requests')
  @HrPrototypeContained('staff.leave.request.list')
  @ApiOperation(Docs.FIND_ALL_OPERATION)
  @ApiOkResponse(Docs.FIND_ALL_OK)
  findAll(@Query() query: WorkLeaveLeaveListQueryDto, @Req() req: Request) {
    return listLeaveRequests(this.ctx.deps, actorOf(req), query);
  }

  @Post('requests/:id/decisions')
  @HrPrototypeContained('staff.leave.request.decide')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation(Docs.DECIDE_OPERATION)
  @ApiCreatedResponse(Docs.DECIDE_CREATED)
  @ApiConflictResponse(Docs.DECIDE_CONFLICT)
  @ReplayedThrough(decisionReplayView)
  decide(
    @Param('id', ParseUUIDPipe) requestId: string,
    @Body() body: WorkLeaveDecisionDto,
    @Req() req: Request,
  ) {
    const actor = actorOf(req);
    return refusalWroteNothing(() =>
      decideLeave(this.ctx.deps, actor, requestId, body),
    );
  }

  @Post('requests/:id/cancel')
  @HrPrototypeContained('staff.leave.request.cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation(Docs.CANCEL_OPERATION)
  @ApiOkResponse(Docs.CANCEL_OK)
  @ApiConflictResponse(Docs.CANCEL_CONFLICT)
  cancel(
    @Param('id', ParseUUIDPipe) requestId: string,
    @Body() body: WorkLeaveVersionedIntentDto,
    @Req() req: Request,
  ) {
    const actor = actorOf(req);
    return refusalWroteNothing(() =>
      cancelLeaveRequest(this.ctx.deps, actor, requestId, body),
    );
  }

  @Get('balance/:staffId')
  @HrPrototypeContained('staff.leave.balance.read')
  @ApiOperation(Docs.GET_BALANCE_OPERATION)
  @ApiOkResponse(Docs.GET_BALANCE_OK)
  getBalance(
    @Param('staffId', ParseUUIDPipe) staffId: string,
    @Req() req: Request,
  ) {
    return readLedgerBalance(this.ctx.deps, actorOf(req), staffId);
  }
}
