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
import { PayrollRecoveryService } from './payroll/payroll-recovery.service';
import { StaffPayrollRecoveryResponseDto } from './dto/staff-payroll-command-response.dto';

/**
 * Restricted recovery route (FR-018). Deliberately not behind the payroll
 * profile gate: a disabled profile must not strand initiated payments. Access
 * is decided by the run's recovery grant inside the service.
 */
@ApiTags('Payroll')
@ApiBearerAuth('supabase-jwt')
@Controller('payroll')
@UseGuards(SupabaseGuard, PayrollCapabilityGuard)
@UseInterceptors(PayrollLogInterceptor)
export class PayrollRecoveryController {
  constructor(private readonly recovery: PayrollRecoveryService) {}

  @Get('runs/:runId/recovery/instructions')
  @RequiresPayrollCapability('payroll.recovery')
  @ApiOperation({
    summary:
      'Restricted view of initiated instructions for reconciliation (FR-018)',
  })
  @ApiResponse({ status: 404, description: 'Not found or no recovery grant' })
  @ApiResponse({
    status: 200,
    type: StaffPayrollRecoveryResponseDto,
    description: 'OK',
  })
  instructionStates(
    @Req() req: RoleScopedRequest,
    @Param('runId', ParseUUIDPipe) runId: string,
  ) {
    return this.recovery.instructionStates(actorFromRequest(req), runId);
  }
}
