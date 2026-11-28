import {
  Body,
  Controller,
  Post,
  Req,
  UseGuards,
  UseInterceptors,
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
import { PayrollReconciliationDto } from './dto/payroll-reconciliation.dto';
import { PayrollReconciliationService } from './payroll/payroll-reconciliation.service';
import { PayrollLogInterceptor } from './payroll/payroll-log.interceptor';
import { actorFromRequest } from './payroll/payroll-run-view';
import { PayrollStepUpGuard } from './payroll/payroll-step-up';
import { StaffPayrollReconciliationResponseDto } from './dto/staff-payroll-command-response.dto';

/**
 * Restricted payment reconciliation (FR-008, FR-017). The payroll.reconcile
 * capability decides access; a role label grants nothing.
 */
@ApiTags('Payroll')
@ApiBearerAuth('supabase-jwt')
@Controller('payroll')
@UseGuards(SupabaseGuard, PayrollCapabilityGuard)
@UseInterceptors(PayrollLogInterceptor)
export class PayrollReconciliationController {
  constructor(private readonly reconciliation: PayrollReconciliationService) {}

  @Post('payment-reconciliations')
  @RequiresPayrollCapability('payroll.reconcile')
  @UseGuards(PayrollStepUpGuard)
  @ApiOperation({
    summary:
      'Record SETTLED or RETURNED only by citing an authenticated provider evidence row (FR-008, FR-017)',
  })
  @ApiResponse({
    status: 201,
    type: StaffPayrollReconciliationResponseDto,
    description: 'Reconciliation recorded or replayed',
  })
  @ApiResponse({
    status: 403,
    description: 'Missing payroll.reconcile capability',
  })
  @ApiResponse({
    status: 422,
    description:
      'No authenticated evidence row for this instruction and outcome',
  })
  record(@Req() req: RoleScopedRequest, @Body() dto: PayrollReconciliationDto) {
    return this.reconciliation.recordReconciliation(actorFromRequest(req), dto);
  }
}
