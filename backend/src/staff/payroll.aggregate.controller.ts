import {
  Controller,
  Get,
  Param,
  Query,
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
import { PayrollAggregateQueryDto } from './dto/payroll.dto';
import { PayrollLogInterceptor } from './payroll/payroll-log.interceptor';
import { actorFromRequest } from './payroll/payroll-run-view';
import { PayrollAggregateService } from './payroll/payroll-aggregate.service';
import { StaffPayrollAggregateResponseDto } from './dto/staff-payroll-command-response.dto';

/** Payroll aggregates with small-cohort and purpose protection (FR-028). */
@ApiTags('Payroll')
@ApiBearerAuth('supabase-jwt')
@Controller('payroll')
@UseGuards(SupabaseGuard, PayrollCapabilityGuard)
@UseInterceptors(PayrollLogInterceptor)
export class PayrollAggregateController {
  constructor(private readonly aggregates: PayrollAggregateService) {}

  @Get('runs/:runId/aggregates')
  @RequiresPayrollCapability('payroll.aggregate.read')
  @ApiOperation({
    summary:
      'Per-currency payroll totals; small cohorts suppressed and other purposes denied (FR-028)',
  })
  @ApiResponse({ status: 403, description: 'Purpose not served' })
  @ApiResponse({
    status: 422,
    description: 'Disclosure threshold not configured',
  })
  @ApiResponse({
    status: 200,
    type: StaffPayrollAggregateResponseDto,
    description: 'OK',
  })
  aggregate(
    @Req() req: RoleScopedRequest,
    @Param('runId', ParseUUIDPipe) runId: string,
    @Query() query: PayrollAggregateQueryDto,
  ) {
    return this.aggregates.aggregates(
      actorFromRequest(req),
      runId,
      query.purpose,
    );
  }
}
