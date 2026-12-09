import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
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
import { PayrollIdempotencyKeyGuard } from './payroll/payroll-idempotency-key.guard';
import { PayrollLogInterceptor } from './payroll/payroll-log.interceptor';
import { PayrollPayslipIssueService } from './payroll/payroll-payslip-issue.service';
import { actorFromRequest } from './payroll/payroll-run-view';
import { PayrollStepUpGuard } from './payroll/payroll-step-up';
import {
  PayrollPayslipIssueDto,
  PayrollPayslipIssueResponseDto,
  PayrollPayslipListQueryDto,
  PayrollPayslipPageResponseDto,
  PayrollPayslipResponseDto,
} from './dto/payroll-documents.dto';

/**
 * Payslip documents (FR-009, FR-023, FR-024, US-29.4). Issue is a separate
 * payroll.export operation over the approved snapshot; read is the employee
 * concerned or a run payroll grant; everything else is a non-disclosing 404.
 * No response claims bank initiation or settlement.
 */
@ApiTags('Payroll')
@ApiBearerAuth('supabase-jwt')
@Controller('payroll')
@UseGuards(SupabaseGuard, PayrollCapabilityGuard)
@UseInterceptors(PayrollLogInterceptor)
export class PayrollDocumentsController {
  constructor(private readonly payslips: PayrollPayslipIssueService) {}

  @Post('runs/:runId/payslips')
  @RequiresPayrollCapability('payroll.export')
  @UseGuards(PayrollStepUpGuard)
  @UseGuards(PayrollIdempotencyKeyGuard)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary: 'Issue per-employee payslips from the approved run (FR-023)',
  })
  @ApiCreatedResponse({ type: PayrollPayslipIssueResponseDto })
  @ApiResponse({ status: 400, description: 'Idempotency-Key missing' })
  @ApiResponse({ status: 404, description: 'Run not visible to caller' })
  @ApiResponse({ status: 409, description: 'No current approval' })
  issue(
    @Req() req: RoleScopedRequest,
    @Param('runId', ParseUUIDPipe) runId: string,
    @Body() dto: PayrollPayslipIssueDto,
  ) {
    return this.payslips.issue(actorFromRequest(req), runId, dto);
  }

  @Get('payslips')
  @RequiresPayrollCapability('payroll.payslip.read-own')
  @ApiOperation({
    summary: 'My payslips: own approved payslips, newest first (FR-023)',
  })
  @ApiOkResponse({ type: PayrollPayslipPageResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid cursor or limit' })
  listMine(
    @Req() req: RoleScopedRequest,
    @Query() query: PayrollPayslipListQueryDto,
  ) {
    return this.payslips.listMine(actorFromRequest(req), query);
  }

  @Get('payslips/:payslipId')
  @RequiresPayrollCapability(
    'payroll.payslip.read-own',
    'payroll.approve',
    'payroll.export',
  )
  @ApiOperation({
    summary: 'One payslip for the employee concerned or a payroll grant',
  })
  @ApiOkResponse({ type: PayrollPayslipResponseDto })
  @ApiResponse({
    status: 404,
    description: 'Not found or not visible to caller',
  })
  read(
    @Req() req: RoleScopedRequest,
    @Param('payslipId', ParseUUIDPipe) payslipId: string,
  ) {
    return this.payslips.read(actorFromRequest(req), payslipId);
  }
}
