import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  PayrollAcceptanceDto,
  PayrollRunCreateDto,
  PayrollSourceChangeDto,
} from './dto/payroll.dto';
import { PayrollInitiationDto } from './dto/payroll-initiation.dto';
import { actorFromRequest } from './payroll/payroll-run-view';
import { PayrollRunService } from './payroll/payroll-run.service';
import { PayrollApprovalService } from './payroll/payroll-approval.service';
import { PayrollPaymentService } from './payroll/payroll-payment.service';
import { PayrollPayslipService } from './payroll/payroll-payslip.service';
import { PayrollStepUpGuard } from './payroll/payroll-step-up';
import { PayrollLimited } from './payroll/payroll-principal-limit';

/**
 * Payroll sandbox routes. Every route is refused with RELEASE.OPERATION.DISABLED
 * unless the profile enables payroll (FR-025). There is no export route here:
 * bank-file generation is reached through PayrollExportService, and the V1
 * export route keeps its ReleaseOperationDisabledGuard.
 */
@ApiTags('Payroll')
@ApiBearerAuth('supabase-jwt')
@Controller('payroll')
@UseGuards(SupabaseGuard, RolesGuard)
export class PayrollController {
  constructor(
    private readonly runs: PayrollRunService,
    private readonly approvals: PayrollApprovalService,
    private readonly payments: PayrollPaymentService,
    private readonly payslips: PayrollPayslipService,
  ) {}

  @Post('runs')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({ summary: 'Freeze a payroll cohort into a new run (sandbox)' })
  @ApiResponse({ status: 201, description: 'Run frozen' })
  @ApiResponse({ status: 422, description: 'Cohort or rule set refused' })
  createRun(@Req() req: RoleScopedRequest, @Body() dto: PayrollRunCreateDto) {
    return this.runs.createRun(actorFromRequest(req), dto);
  }

  @Post('runs/:runId/calculations')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({
    summary:
      'Calculate exact lines; approves, pays and issues nothing (FR-012)',
  })
  @ApiResponse({
    status: 201,
    description: 'Calculation result with non-effects',
  })
  calculate(@Req() req: RoleScopedRequest, @Param('runId') runId: string) {
    return this.runs.calculate(actorFromRequest(req), runId);
  }

  @Post('runs/:runId/source-changes')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({
    summary: 'Report a source change; invalidates approvals (FR-002)',
  })
  sourceChange(
    @Req() req: RoleScopedRequest,
    @Param('runId') runId: string,
    @Body() dto: PayrollSourceChangeDto,
  ) {
    return this.runs.sourceChange(actorFromRequest(req), runId, dto);
  }

  @Post('runs/:runId/approvals')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @PayrollLimited('approve') // FR-032: configured approvals/principal/hour
  @UseGuards(PayrollStepUpGuard)
  @ApiOperation({ summary: 'Approve the exact calculated run (FR-001)' })
  approve(@Req() req: RoleScopedRequest, @Param('runId') runId: string) {
    return this.approvals.approve(actorFromRequest(req), runId);
  }

  @Post('runs/:runId/instructions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @PayrollLimited('initiate') // FR-032: configured initiation batches/principal/hour
  @UseGuards(PayrollStepUpGuard)
  @ApiOperation({
    summary:
      'Create per-employee instructions and attempt each once under one intent (FR-016)',
  })
  createInstructions(
    @Req() req: RoleScopedRequest,
    @Param('runId') runId: string,
    @Body() dto: PayrollInitiationDto,
  ) {
    return this.payments.createInstructions(actorFromRequest(req), runId, dto);
  }

  @Post('runs/:runId/payment-batches/acceptance')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({
    summary: 'Record authenticated sandbox batch acceptance (FR-029, FR-030)',
  })
  acceptBatch(
    @Req() req: RoleScopedRequest,
    @Param('runId') runId: string,
    @Body() dto: PayrollAcceptanceDto,
  ) {
    return this.payments.acceptBatch(actorFromRequest(req), runId, dto);
  }

  @Get('runs/:runId/payment-summary')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({
    summary: 'Instructed, accepted and settled value kept distinct (FR-030)',
  })
  paymentSummary(@Req() req: RoleScopedRequest, @Param('runId') runId: string) {
    return this.payments.summary(actorFromRequest(req), runId);
  }

  @Get('runs/:runId/employees/:employeeId/payslip')
  @SkipRoles()
  @ApiOperation({
    summary:
      'Scoped payslip for the employee concerned or a payroll grant (FR-024)',
  })
  @ApiResponse({
    status: 404,
    description: 'Not found or not visible to caller',
  })
  payslip(
    @Req() req: RoleScopedRequest,
    @Param('runId') runId: string,
    @Param('employeeId') employeeId: string,
  ) {
    return this.payslips.payslip(actorFromRequest(req), runId, employeeId);
  }
}
