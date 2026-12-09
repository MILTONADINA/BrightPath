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
import { PayrollLogInterceptor } from './payroll/payroll-log.interceptor';
import { actorFromRequest } from './payroll/payroll-run-view';
import { PayrollRunReadService } from './payroll/payroll-run-read.service';
import {
  PayrollRunDetailResponseDto,
  PayrollRunListQueryDto,
  PayrollRunPageResponseDto,
} from './dto/payroll-runs-read.dto';

/**
 * List/read payroll runs (spec API table). payroll.prepare or payroll.approve
 * at the employer school; profile-gated; no money or payee data in either
 * response; a run outside the caller's schools is a non-disclosing 404.
 */
@ApiTags('Payroll')
@ApiBearerAuth('supabase-jwt')
@Controller('payroll')
@UseGuards(SupabaseGuard, PayrollCapabilityGuard)
@UseInterceptors(PayrollLogInterceptor)
export class PayrollRunsReadController {
  constructor(private readonly reads: PayrollRunReadService) {}

  @Get('runs')
  @RequiresPayrollCapability('payroll.prepare', 'payroll.approve')
  @ApiOperation({
    summary: 'Keyset page of payroll runs (default 25, max 100)',
  })
  @ApiOkResponse({ type: PayrollRunPageResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid cursor or limit' })
  @ApiResponse({ status: 403, description: 'Disabled or no capability' })
  list(@Req() req: RoleScopedRequest, @Query() query: PayrollRunListQueryDto) {
    return this.reads.list(actorFromRequest(req), query);
  }

  @Get('runs/:runId')
  @RequiresPayrollCapability('payroll.prepare', 'payroll.approve')
  @ApiOperation({ summary: 'One payroll run: state, digests and counts' })
  @ApiOkResponse({ type: PayrollRunDetailResponseDto })
  @ApiResponse({
    status: 404,
    description: 'Not found or not visible to caller',
  })
  get(
    @Req() req: RoleScopedRequest,
    @Param('runId', ParseUUIDPipe) runId: string,
  ) {
    return this.reads.get(actorFromRequest(req), runId);
  }
}
