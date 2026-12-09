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
import { PayrollCorrectionDto } from './dto/payroll-correction.dto';
import { PayrollCorrectionService } from './payroll/payroll-correction.service';
import { PayrollLogInterceptor } from './payroll/payroll-log.interceptor';
import { actorFromRequest } from './payroll/payroll-run-view';
import { PayrollStepUpGuard } from './payroll/payroll-step-up';
import { PayrollLimited } from './payroll/payroll-principal-limit';
import { StaffPayrollCorrectionResponseDto } from './dto/staff-payroll-command-response.dto';

/**
 * Linked correction versions and headroom (FR-007, FR-008, US-29.6). Kept
 * apart from the payroll controller so that controller stays under its cap.
 */
@ApiTags('Payroll')
@ApiBearerAuth('supabase-jwt')
@Controller('payroll')
@UseGuards(SupabaseGuard, PayrollCapabilityGuard)
@UseInterceptors(PayrollLogInterceptor)
export class PayrollCorrectionController {
  constructor(private readonly corrections: PayrollCorrectionService) {}

  @Post('runs/:runId/corrections')
  @RequiresPayrollCapability('payroll.prepare')
  @ApiOperation({
    summary:
      'Append a linked correction version and report exact remaining payable headroom (FR-007, FR-008)',
  })
  @ApiResponse({
    status: 201,
    type: StaffPayrollCorrectionResponseDto,
    description: 'Version appended or replayed',
  })
  @ApiResponse({ status: 403, description: 'Caller is not the preparer' })
  @ApiResponse({ status: 409, description: 'Run has no current approval' })
  @ApiResponse({
    status: 422,
    description: 'Invalid delta or correction below committed value',
  })
  correct(
    @Req() req: RoleScopedRequest,
    @Param('runId', ParseUUIDPipe) runId: string,
    @Body() dto: PayrollCorrectionDto,
  ) {
    return this.corrections.recordCorrection(actorFromRequest(req), runId, dto);
  }

  @Post('runs/:runId/corrections/:correctionId/approval')
  @RequiresPayrollCapability('payroll.approve')
  @PayrollLimited('approve') // FR-032: configured approvals/principal/hour
  @UseGuards(PayrollStepUpGuard)
  @ApiOperation({
    summary:
      'Approve a pending correction; the approver must hold payroll.approve and not be its preparer (FR-007)',
  })
  // POST without @HttpCode: Nest sends 201, so 201 is what is documented.
  @ApiResponse({
    status: 201,
    type: StaffPayrollCorrectionResponseDto,
    description: 'Correction approved or replayed',
  })
  @ApiResponse({
    status: 403,
    description: 'Self-approval or missing capability',
  })
  @ApiResponse({
    status: 409,
    description: 'An earlier version is still pending',
  })
  approveCorrection(
    @Req() req: RoleScopedRequest,
    @Param('runId', ParseUUIDPipe) runId: string,
    @Param('correctionId', ParseUUIDPipe) correctionId: string,
  ) {
    return this.corrections.approveCorrection(
      actorFromRequest(req),
      runId,
      correctionId,
    );
  }
}
