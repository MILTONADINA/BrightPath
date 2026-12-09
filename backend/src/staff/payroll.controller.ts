import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
  UseInterceptors,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest } from '../auth/roles.guard';
import {
  PayrollCapabilityGuard,
  RequiresPayrollCapability,
} from './payroll/payroll-capability.guard';
import {
  PayrollAcceptanceDto,
  PayrollRunCreateDto,
  PayrollSourceChangeDto,
} from './dto/payroll.dto';
import { PayrollInitiationDto } from './dto/payroll-initiation.dto';
import { PayrollLogInterceptor } from './payroll/payroll-log.interceptor';
import { actorFromRequest } from './payroll/payroll-run-view';
import { PayrollRunService } from './payroll/payroll-run.service';
import { PayrollApprovalService } from './payroll/payroll-approval.service';
import { PayrollPaymentService } from './payroll/payroll-payment.service';
import { PayrollStepUpGuard } from './payroll/payroll-step-up';
import { PayrollLimited } from './payroll/payroll-principal-limit';
import * as Api from './payroll/payroll-response-contract.helper';
import type * as Res from './dto/staff-payroll-response.dto';
import { StaffPayrollRunSummaryDto as RunSummary } from './dto/staff-payroll-response.dto';
import { StaffPayrollCalculateResponseDto } from './dto/staff-payroll-command-response.dto';

/** Payroll sandbox routes, refused unless the profile enables payroll (FR-025); no export route (V1 guard stays). */
@ApiTags('Payroll')
@ApiBearerAuth('supabase-jwt')
@Controller('payroll')
@UseGuards(SupabaseGuard, PayrollCapabilityGuard)
@UseInterceptors(PayrollLogInterceptor)
export class PayrollController {
  constructor(
    private readonly runs: PayrollRunService,
    private readonly approvals: PayrollApprovalService,
    private readonly payments: PayrollPaymentService,
  ) {}

  @Post('runs')
  @RequiresPayrollCapability('payroll.prepare')
  @ApiOperation({ summary: 'Freeze a payroll cohort into a new run (sandbox)' })
  @ApiResponse({ status: 201, type: RunSummary, description: 'Run frozen' })
  @ApiResponse({ status: 422, description: 'Cohort or rule set refused' })
  createRun(@Req() req: RoleScopedRequest, @Body() dto: PayrollRunCreateDto) {
    return this.runs.createRun(actorFromRequest(req), dto);
  }

  @Post('runs/:runId/calculations')
  @RequiresPayrollCapability('payroll.prepare')
  @ApiOperation({
    summary:
      'Calculate exact lines; approves, pays and issues nothing (FR-012)',
  })
  @ApiResponse({
    status: 201,
    type: StaffPayrollCalculateResponseDto,
    description: 'Calculation result with non-effects',
  })
  calculate(
    @Req() req: RoleScopedRequest,
    @Param('runId', ParseUUIDPipe) runId: string,
  ) {
    return this.runs.calculate(actorFromRequest(req), runId);
  }

  @Post('runs/:runId/source-changes')
  @RequiresPayrollCapability('payroll.prepare')
  @Api.ApiPayrollSourceChangeCreated()
  sourceChange(
    @Req() req: RoleScopedRequest,
    @Param('runId', ParseUUIDPipe) runId: string,
    @Body() dto: PayrollSourceChangeDto,
  ): Promise<Res.StaffPayrollSourceChangeResponseDto> {
    return this.runs.sourceChange(actorFromRequest(req), runId, dto);
  }

  @Post('runs/:runId/approvals')
  @RequiresPayrollCapability('payroll.approve')
  @PayrollLimited('approve') // FR-032: configured approvals/principal/hour
  @UseGuards(PayrollStepUpGuard)
  @Api.ApiPayrollApprovalCreated()
  approve(
    @Req() req: RoleScopedRequest,
    @Param('runId', ParseUUIDPipe) runId: string,
  ): Promise<Res.StaffPayrollApprovalResponseDto> {
    return this.approvals.approve(actorFromRequest(req), runId);
  }

  @Post('runs/:runId/instructions')
  @RequiresPayrollCapability('payroll.payment.initiate')
  @PayrollLimited('initiate') // FR-032: configured initiation batches/principal/hour
  @UseGuards(PayrollStepUpGuard)
  @Api.ApiPayrollInstructionsCreated()
  createInstructions(
    @Req() req: RoleScopedRequest,
    @Param('runId', ParseUUIDPipe) runId: string,
    @Body() dto: PayrollInitiationDto,
  ): Promise<Res.StaffPayrollInstructionsCreatedResponseDto> {
    return this.payments.createInstructions(actorFromRequest(req), runId, dto);
  }

  @Post('runs/:runId/payment-batches/acceptance')
  @RequiresPayrollCapability('payroll.payment.initiate')
  @Api.ApiPayrollAcceptanceCreated()
  acceptBatch(
    @Req() req: RoleScopedRequest,
    @Param('runId', ParseUUIDPipe) runId: string,
    @Body() dto: PayrollAcceptanceDto,
  ): Promise<Res.StaffPayrollPaymentSummaryResponseDto> {
    return this.payments.acceptBatch(actorFromRequest(req), runId, dto);
  }

  @Get('runs/:runId/payment-summary')
  @RequiresPayrollCapability(
    'payroll.payment.initiate',
    'payroll.reconcile',
    'payroll.approve',
  )
  @Api.ApiPayrollPaymentSummaryOk()
  paymentSummary(
    @Req() req: RoleScopedRequest,
    @Param('runId', ParseUUIDPipe) runId: string,
  ): Promise<Res.StaffPayrollPaymentSummaryResponseDto> {
    return this.payments.summary(actorFromRequest(req), runId);
  }
}
