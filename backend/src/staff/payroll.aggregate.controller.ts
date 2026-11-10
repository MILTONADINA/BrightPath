import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PayrollAggregateQueryDto } from './dto/payroll.dto';
import { actorFromRequest } from './payroll/payroll-run-view';
import { PayrollAggregateService } from './payroll/payroll-aggregate.service';

/** Payroll aggregates with small-cohort and purpose protection (FR-028). */
@ApiTags('Payroll')
@ApiBearerAuth('supabase-jwt')
@Controller('payroll')
@UseGuards(SupabaseGuard, RolesGuard)
export class PayrollAggregateController {
  constructor(private readonly aggregates: PayrollAggregateService) {}

  @Get('runs/:runId/aggregates')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({
    summary:
      'Per-currency payroll totals; small cohorts suppressed and other purposes denied (FR-028)',
  })
  @ApiResponse({ status: 200, description: 'Per-currency payroll aggregates' })
  @ApiResponse({ status: 403, description: 'Purpose not served' })
  @ApiResponse({
    status: 422,
    description: 'Disclosure threshold not configured',
  })
  aggregate(
    @Req() req: RoleScopedRequest,
    @Param('runId') runId: string,
    @Query() query: PayrollAggregateQueryDto,
  ) {
    return this.aggregates.aggregates(
      actorFromRequest(req),
      runId,
      query.purpose,
    );
  }
}
