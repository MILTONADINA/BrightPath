import {
  Body,
  Controller,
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
import { PayrollReturnDto } from './dto/payroll.dto';
import { PayrollLogInterceptor } from './payroll/payroll-log.interceptor';
import { actorFromRequest } from './payroll/payroll-run-view';
import { PayrollPaymentService } from './payroll/payroll-payment.service';
import { StaffPayrollReturnResponseDto } from './dto/staff-payroll-command-response.dto';

/**
 * Authenticated payment returns (FR-019, FR-020). Kept apart from the payroll
 * controller so that controller stays under its size cap.
 */
@ApiTags('Payroll')
@ApiBearerAuth('supabase-jwt')
@Controller('payroll')
@UseGuards(SupabaseGuard, PayrollCapabilityGuard)
@UseInterceptors(PayrollLogInterceptor)
export class PayrollReturnController {
  constructor(private readonly payments: PayrollPaymentService) {}

  @Post('runs/:runId/payment-returns')
  @RequiresPayrollCapability('payroll.reconcile')
  @ApiOperation({
    summary:
      'Record an authenticated return as a new fact; triggers employee-safe recovery (FR-019, FR-020)',
  })
  @ApiResponse({
    status: 422,
    description:
      'Unauthenticated, wrong-environment or unknown-instruction return',
  })
  @ApiResponse({
    status: 201,
    type: StaffPayrollReturnResponseDto,
    description: 'Created',
  })
  recordReturn(
    @Req() req: RoleScopedRequest,
    @Param('runId', ParseUUIDPipe) runId: string,
    @Body() dto: PayrollReturnDto,
  ) {
    return this.payments.recordReturn(actorFromRequest(req), runId, dto);
  }
}
