import {
  Body,
  Controller,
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
  ApiCreatedResponse,
  ApiOkResponse,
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
  publishLeavePolicy,
  recordAccrual,
} from './work-leave-leave-policy.helper';
import {
  reconcileEmergencyLeave,
  recordEmergencyLeave,
} from './work-leave-leave-emergency.helper';
import {
  WorkLeaveAccrualDto,
  WorkLeaveEmergencyRecordDto,
  WorkLeavePublishLeavePolicyDto,
  WorkLeaveReconcileEmergencyDto,
} from './dto/work-leave-leave.dto';
import * as WLCmd from './dto/work-leave-command-response.dto';

/**
 * Leave policy versions and the manual emergency procedure. The ledger
 * balance is GET /staff/leave/balance/:staffId on the re-pointed LeaveController.
 */
@ApiTags('Staff Work and Leave')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({ description: 'Not found in caller scope' })
@Controller('staff/leave')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class WorkLeaveLeaveAdminController {
  constructor(private readonly ctx: WorkLeaveDepsProvider) {}

  @Post('policy-versions')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Publish the school-signed leave policy version (no code defaults)',
  })
  @ApiCreatedResponse({
    type: WLCmd.StaffWorkLeavePolicyVersionRowDto,
    description: 'The published policy version',
  })
  publishPolicy(
    @Body() body: WorkLeavePublishLeavePolicyDto,
    @Req() req: Request,
  ) {
    return publishLeavePolicy(this.ctx.deps, actorOf(req), body);
  }

  @Post('accruals')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Append an accrual ledger entry bounded by the effective policy',
  })
  @ApiCreatedResponse({
    type: WLCmd.StaffWorkLeaveLedgerEntryRowDto,
    description: 'The appended ACCRUAL ledger entry',
  })
  accrue(@Body() body: WorkLeaveAccrualDto, @Req() req: Request) {
    return recordAccrual(this.ctx.deps, actorOf(req), body);
  }

  @Post('emergency-records')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Record manual emergency leave (minimum identity) during an outage',
  })
  @ApiCreatedResponse({
    type: WLCmd.StaffWorkLeaveEmergencyRecordRowDto,
    description: 'The emergency record',
  })
  recordEmergency(
    @Body() body: WorkLeaveEmergencyRecordDto,
    @Req() req: Request,
  ) {
    return recordEmergencyLeave(this.ctx.deps, actorOf(req), body);
  }

  @Post('emergency-records/:id/reconcile')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Reconcile an emergency record to its leave request exactly once',
  })
  @ApiOkResponse({
    type: WLCmd.StaffWorkLeaveEmergencyRecordRowDto,
    description: 'The reconciled emergency record',
  })
  reconcile(
    @Param('id', ParseUUIDPipe) recordId: string,
    @Body() body: WorkLeaveReconcileEmergencyDto,
    @Req() req: Request,
  ) {
    return reconcileEmergencyLeave(this.ctx.deps, actorOf(req), recordId, body);
  }
}
