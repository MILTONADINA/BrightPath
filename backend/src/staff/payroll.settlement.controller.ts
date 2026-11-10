import { Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PayrollSettlementDto } from './dto/payroll.dto';
import { actorFromRequest } from './payroll/payroll-run-view';
import { PayrollSettlementService } from './payroll/payroll-settlement.service';

/**
 * Provider settlement results (FR-021, FR-022). Kept apart from the payroll
 * controller so that controller stays under its size cap.
 */
@ApiTags('Payroll')
@ApiBearerAuth('supabase-jwt')
@Controller('payroll')
@UseGuards(SupabaseGuard, RolesGuard)
export class PayrollSettlementController {
  constructor(private readonly settlements: PayrollSettlementService) {}

  @Post('runs/:runId/payment-settlements')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({
    summary:
      'Record an authenticated per-instruction settlement result; partial, wrong-currency or duplicate results stay UNRESOLVED (FR-021, FR-022)',
  })
  @ApiResponse({
    status: 422,
    description:
      'Unauthenticated, wrong-environment or unknown-instruction result',
  })
  recordSettlement(
    @Req() req: RoleScopedRequest,
    @Param('runId') runId: string,
    @Body() dto: PayrollSettlementDto,
  ) {
    return this.settlements.recordSettlement(actorFromRequest(req), runId, dto);
  }
}
