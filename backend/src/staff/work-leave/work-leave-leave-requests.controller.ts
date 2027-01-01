import { refusalWroteNothing } from './work-leave-no-effect.helper';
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
import { WorkLeaveDepsProvider, actorOf } from './work-leave-deps.provider';
import {
  appealLeaveRequest,
  readLeaveEvidence,
} from './work-leave-leave-request.helper';
import { WorkLeaveLeaveAppealDto } from './dto/work-leave-leave.dto';
import { WorkLeaveLeaveRequestViewDto } from './dto/work-leave-leave-response.dto';
import * as WLCmd from './dto/work-leave-command-response.dto';

/**
 * Appeal and restricted-evidence routes of a leave request (FR-011/FR-012).
 * Create, list, the single decision operation, cancel and the ledger balance
 * live on the re-pointed LeaveController (backend/src/staff/leave); there is
 * one implementation per operation and no versioned-requests alias.
 */
@ApiTags('Staff Leave')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'Capability not granted or separation of duties',
})
@ApiNotFoundResponse({ description: 'Not found in caller scope' })
@Controller('staff/leave')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class WorkLeaveLeaveRequestsController {
  constructor(private readonly ctx: WorkLeaveDepsProvider) {}

  @Post('requests/:id/appeals')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Appeal a rejection or partial approval (requester)',
  })
  @ApiCreatedResponse({ type: WorkLeaveLeaveRequestViewDto })
  @ApiConflictResponse({ description: 'Stale version or state not appealable' })
  appeal(
    @Param('id', ParseUUIDPipe) requestId: string,
    @Body() body: WorkLeaveLeaveAppealDto,
    @Req() req: Request,
  ) {
    const actor = actorOf(req);
    return refusalWroteNothing(() =>
      appealLeaveRequest(this.ctx.deps, actor, requestId, body),
    );
  }

  @Get('requests/:id/evidence')
  @ApiOperation({
    summary:
      'Restricted evidence for the designated decider; access is audited',
  })
  @ApiOkResponse({
    type: WLCmd.StaffWorkLeaveEvidenceResponseDto,
    description: 'Typed evidence references (no URLs)',
  })
  evidence(@Param('id', ParseUUIDPipe) requestId: string, @Req() req: Request) {
    return readLeaveEvidence(this.ctx.deps, actorOf(req), requestId);
  }
}
