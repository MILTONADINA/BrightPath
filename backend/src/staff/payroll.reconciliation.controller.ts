import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PayrollReconciliationDto } from './dto/payroll-reconciliation.dto';
import { PayrollReconciliationService } from './payroll/payroll-reconciliation.service';
import { actorFromRequest } from './payroll/payroll-run-view';
import { PayrollStepUpGuard } from './payroll/payroll-step-up';

/**
 * Restricted payment reconciliation (FR-008, FR-017). The payroll.reconcile
 * capability decides access; the role list only narrows the presentation.
 */
@ApiTags('Payroll')
@ApiBearerAuth('supabase-jwt')
@Controller('payroll')
@UseGuards(SupabaseGuard, RolesGuard)
export class PayrollReconciliationController {
  constructor(private readonly reconciliation: PayrollReconciliationService) {}

  @Post('payment-reconciliations')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @UseGuards(PayrollStepUpGuard)
  @ApiOperation({
    summary:
      'Record SETTLED or RETURNED only by citing an authenticated provider evidence row (FR-008, FR-017)',
  })
  @ApiResponse({
    status: 201,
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
