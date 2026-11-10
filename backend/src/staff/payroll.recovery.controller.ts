import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { actorFromRequest } from './payroll/payroll-run-view';
import { PayrollRecoveryService } from './payroll/payroll-recovery.service';

/**
 * Restricted recovery route (FR-018). Deliberately not behind the payroll
 * profile gate: a disabled profile must not strand initiated payments. Access
 * is decided by the run's recovery grant inside the service.
 */
@ApiTags('Payroll')
@ApiBearerAuth('supabase-jwt')
@Controller('payroll')
@UseGuards(SupabaseGuard, RolesGuard)
export class PayrollRecoveryController {
  constructor(private readonly recovery: PayrollRecoveryService) {}

  @Get('runs/:runId/recovery/instructions')
  @SkipRoles()
  @ApiOperation({
    summary:
      'Restricted view of initiated instructions for reconciliation (FR-018)',
  })
  @ApiResponse({
    status: 200,
    description: 'Restricted instruction states for reconciliation',
  })
  @ApiResponse({ status: 404, description: 'Not found or no recovery grant' })
  instructionStates(
    @Req() req: RoleScopedRequest,
    @Param('runId') runId: string,
  ) {
    return this.recovery.instructionStates(actorFromRequest(req), runId);
  }
}
