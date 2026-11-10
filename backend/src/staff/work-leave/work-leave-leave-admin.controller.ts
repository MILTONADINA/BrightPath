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
  readLedgerBalance,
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

/** Leave policy versions, ledger balance and the manual emergency procedure. */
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
  @ApiOperation({ summary: 'Publish the school-signed leave policy version (no code defaults)' })
  publishPolicy(@Body() body: WorkLeavePublishLeavePolicyDto, @Req() req: Request) {
    return publishLeavePolicy(this.ctx.deps, actorOf(req), body);
  }

  @Post('accruals')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Append an accrual ledger entry bounded by the effective policy' })
  accrue(@Body() body: WorkLeaveAccrualDto, @Req() req: Request) {
    return recordAccrual(this.ctx.deps, actorOf(req), body);
  }

  @Get('ledger-balance/:staffId')
  @ApiOperation({ summary: 'Exact balance per leave type as the ledger SUM' })
  balance(@Param('staffId', ParseUUIDPipe) staffId: string, @Req() req: Request) {
    return readLedgerBalance(this.ctx.deps, actorOf(req), staffId);
  }

  @Post('emergency-records')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Record manual emergency leave (minimum identity) during an outage' })
  recordEmergency(@Body() body: WorkLeaveEmergencyRecordDto, @Req() req: Request) {
    return recordEmergencyLeave(this.ctx.deps, actorOf(req), body);
  }

  @Post('emergency-records/:id/reconcile')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reconcile an emergency record to its leave request exactly once' })
  reconcile(
    @Param('id', ParseUUIDPipe) recordId: string,
    @Body() body: WorkLeaveReconcileEmergencyDto,
    @Req() req: Request,
  ) {
    return reconcileEmergencyLeave(this.ctx.deps, actorOf(req), recordId, body);
  }
}
