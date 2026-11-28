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
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
  ApiResponse,
  ApiCreatedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { WorkLeaveDepsProvider, actorOf } from './work-leave-deps.provider';
import {
  approveTimesheet,
  correctTimesheet,
  prepareTimesheet,
} from './work-leave-timesheet.helper';
import { admitPayrollTimeInput } from './work-leave-payroll-input.helper';
import {
  WorkLeaveApproveTimesheetDto,
  WorkLeaveCorrectTimesheetDto,
  WorkLeavePayrollTimeInputDto,
  WorkLeavePrepareTimesheetDto,
} from './dto/work-leave-timesheet.dto';
import * as WLRes from './dto/work-leave-route-response.dto';
import * as WLCmd from './dto/work-leave-command-response.dto';

/** Timesheets (FR-010) and payroll time input admission (FR-015). */
@ApiTags('Staff Work and Leave')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'Capability not granted or separation of duties',
})
@ApiNotFoundResponse({ description: 'Not found in caller scope' })
@Controller()
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class WorkLeaveTimesheetController {
  constructor(private readonly ctx: WorkLeaveDepsProvider) {}

  @Post('staff/timesheets')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Prepare a timesheet from observations; never self-approves (FR-010)',
  })
  @ApiCreatedResponse({
    description: 'The prepared timesheet (id and version on replay)',
    type: WLRes.StaffWorkLeaveTimesheetPreparedResponseDto,
  })
  prepare(
    @Body() body: WorkLeavePrepareTimesheetDto,
    @Req() req: Request,
  ): Promise<WLRes.StaffWorkLeaveTimesheetPreparedResponseDto> {
    return prepareTimesheet(this.ctx.deps, actorOf(req), body);
  }

  @Post('staff/timesheets/:id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Human approval as a new version after explicit review (FR-010)',
  })
  @ApiConflictResponse({ description: 'Stale version or conflicted approver' })
  @ApiUnprocessableEntityResponse({
    description: 'Disputed, unresolved or leave-overlap entries not reviewed',
  })
  @ApiResponse({
    status: 200,
    type: WLCmd.StaffWorkLeaveTimesheetDecisionDto,
    description: 'OK',
  })
  approve(
    @Param('id', ParseUUIDPipe) timesheetId: string,
    @Body() body: WorkLeaveApproveTimesheetDto,
    @Req() req: Request,
  ) {
    return approveTimesheet(this.ctx.deps, actorOf(req), timesheetId, body);
  }

  @Post('staff/timesheets/:id/corrections')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Human correction as a new linked version (FR-010)',
  })
  @ApiConflictResponse({ description: 'Stale version or conflicted approver' })
  @ApiResponse({
    status: 201,
    type: WLCmd.StaffWorkLeaveTimesheetDecisionDto,
    description: 'Created',
  })
  correct(
    @Param('id', ParseUUIDPipe) timesheetId: string,
    @Body() body: WorkLeaveCorrectTimesheetDto,
    @Req() req: Request,
  ) {
    return correctTimesheet(this.ctx.deps, actorOf(req), timesheetId, body);
  }

  @Post('payroll/time-inputs')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Admit an approved versioned time or leave input to a frozen cohort (FR-015)',
  })
  @ApiUnprocessableEntityResponse({
    description: 'Unapproved source or conflicting versions',
  })
  @ApiResponse({
    status: 201,
    type: WLCmd.StaffWorkLeavePayrollTimeInputRowDto,
    description: 'Created',
  })
  admit(@Body() body: WorkLeavePayrollTimeInputDto, @Req() req: Request) {
    return admitPayrollTimeInput(this.ctx.deps, actorOf(req), body);
  }
}
