import {
  Controller,
  Get,
  Param,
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
import { PayrollLogInterceptor } from './payroll/payroll-log.interceptor';
import { actorFromRequest } from './payroll/payroll-run-view';
import { PayrollPayslipService } from './payroll/payroll-payslip.service';
import { StaffPayrollPayslipResponseDto } from './dto/staff-payroll-command-response.dto';

/** Scoped payslip read (FR-023, FR-024); split from PayrollController for its size cap. */
@ApiTags('Payroll')
@ApiBearerAuth('supabase-jwt')
@Controller('payroll')
@UseGuards(SupabaseGuard, PayrollCapabilityGuard)
@UseInterceptors(PayrollLogInterceptor)
export class PayrollPayslipController {
  constructor(private readonly payslips: PayrollPayslipService) {}

  @Get('runs/:runId/employees/:employeeId/payslip')
  @RequiresPayrollCapability(
    'payroll.payslip.read-own',
    'payroll.approve',
    'payroll.export',
  )
  @ApiOperation({
    summary:
      'Scoped payslip for the employee concerned or a payroll grant (FR-024)',
  })
  @ApiResponse({
    status: 404,
    description: 'Not found or not visible to caller',
  })
  @ApiResponse({
    status: 200,
    type: StaffPayrollPayslipResponseDto,
    description: 'OK',
  })
  payslip(
    @Req() req: RoleScopedRequest,
    @Param('runId', ParseUUIDPipe) runId: string,
    @Param('employeeId', ParseUUIDPipe) employeeId: string,
  ) {
    return this.payslips.payslip(actorFromRequest(req), runId, employeeId);
  }
}
