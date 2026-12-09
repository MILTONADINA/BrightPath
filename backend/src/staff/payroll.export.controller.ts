import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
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
import { PayrollExportService } from './payroll/payroll-export.service';
import { PayrollIdempotencyKeyGuard } from './payroll/payroll-idempotency-key.guard';
import { PayrollLogInterceptor } from './payroll/payroll-log.interceptor';
import { PayrollLimited } from './payroll/payroll-principal-limit';
import { actorFromRequest } from './payroll/payroll-run-view';
import { PayrollStepUpGuard } from './payroll/payroll-step-up';
import {
  PayrollBankExportCreateDto,
  PayrollBankExportFileResponseDto,
  PayrollBankExportMetadataResponseDto,
  PayrollBankExportRetrieveQueryDto,
} from './dto/payroll-bank-export.dto';

/** Shown with every export response: producing a file never pays anyone (FR-003). */
export const PAYROLL_EXPORT_NOTICE = 'Export is not payment';

/**
 * Bank-file generation and retrieval are two separate operations, each
 * re-authorizing caller, purpose and object (FR-003, FR-004). Both need
 * payroll.export, a fresh step-up and the per-principal export limit (FR-032),
 * and both stay disabled until OWNER-EXPORT-001 admits them in the profile.
 * Neither marks wages paid nor starts a provider.
 */
@ApiTags('Payroll')
@ApiBearerAuth('supabase-jwt')
@Controller('payroll')
@UseGuards(SupabaseGuard, PayrollCapabilityGuard)
@UseInterceptors(PayrollLogInterceptor)
export class PayrollExportController {
  constructor(private readonly exportsService: PayrollExportService) {}

  @Post('runs/:runId/bank-exports')
  @RequiresPayrollCapability('payroll.export')
  @PayrollLimited('export') // FR-032: configured export generations/principal/hour
  @UseGuards(PayrollStepUpGuard)
  @UseGuards(PayrollIdempotencyKeyGuard)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary:
      'Generate the bank file from the approved snapshot; never marks paid',
  })
  @ApiCreatedResponse({ type: PayrollBankExportMetadataResponseDto })
  @ApiResponse({ status: 400, description: 'Idempotency-Key missing' })
  @ApiResponse({ status: 403, description: 'Disabled, no grant or step-up' })
  @ApiResponse({ status: 409, description: 'No current approval' })
  @ApiResponse({ status: 429, description: 'Per-principal limit reached' })
  async generate(
    @Req() req: RoleScopedRequest,
    @Param('runId', ParseUUIDPipe) runId: string,
    @Body() dto: PayrollBankExportCreateDto,
  ) {
    const metadata = await this.exportsService.generateBankFile(
      actorFromRequest(req),
      runId,
      dto.intentId,
    );
    return { ...metadata, fileRef: null, notice: PAYROLL_EXPORT_NOTICE };
  }

  @Get('runs/:runId/bank-exports/:exportId')
  @RequiresPayrollCapability('payroll.export')
  @PayrollLimited('export') // FR-032: retrieval is limited like generation
  @UseGuards(PayrollStepUpGuard)
  @ApiOperation({
    summary: 'Retrieve bank-file bytes; re-authorizes caller, purpose, object',
  })
  @ApiOkResponse({ type: PayrollBankExportFileResponseDto })
  @ApiResponse({ status: 403, description: 'Disabled, purpose or step-up' })
  @ApiResponse({
    status: 404,
    description: 'Not found or not visible to caller',
  })
  @ApiResponse({ status: 409, description: 'Approval no longer current' })
  async retrieve(
    @Req() req: RoleScopedRequest,
    @Param('runId', ParseUUIDPipe) runId: string,
    @Param('exportId', ParseUUIDPipe) exportId: string,
    @Query() query: PayrollBankExportRetrieveQueryDto,
  ) {
    const file = await this.exportsService.retrieveBankFile(
      actorFromRequest(req),
      runId,
      exportId,
      query.purpose,
    );
    return { ...file, fileRef: null, notice: PAYROLL_EXPORT_NOTICE };
  }
}
