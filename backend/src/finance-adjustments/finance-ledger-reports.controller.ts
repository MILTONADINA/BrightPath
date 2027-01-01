import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ReadOnlySchoolExport } from '../common/decorators/read-only-school-export.decorator';
import { Throttle } from '@nestjs/throttler';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  FinanceAdjustmentsOperation,
  type FinanceAdjustmentsPrincipal,
} from './finance-adjustments-admission.guard';
import { FinanceAdjustmentsActor } from './finance-adjustments-principal.decorator';
import {
  FinanceAdjustmentsControllerDocs,
  FinanceAdjustmentsMutationDocs,
} from './finance-adjustments-swagger.helper';
import { FinanceReportsService } from './finance-reports.service';
import { FinanceExportsService } from './finance-exports.service';
import {
  FinanceAdjustmentsExportResponseDto,
  FinanceAdjustmentsExportSnapshotDto,
  FinanceAdjustmentsGenerateExportDto,
  FinanceAdjustmentsReportKindParamDto,
  FinanceAdjustmentsReportQueryDto,
  FinanceAdjustmentsReportResponseDto,
} from './dto/finance-adjustments-report.dto';
import { FinanceAdjustmentsIntentOnlyDto } from './dto/finance-adjustments-policy.dto';

/** Feature 18 report projections and snapshot exports (dark). */
@ApiTags('Finance Adjustments')
@FinanceAdjustmentsControllerDocs()
@Controller('finance')
export class FinanceLedgerReportsController {
  constructor(
    private readonly reports: FinanceReportsService,
    private readonly exportsService: FinanceExportsService,
  ) {}

  @Get('ledger-reports/:kind')
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @FinanceAdjustmentsOperation('finance.report.view')
  @ApiOperation({
    summary: 'Complete as-of cohort, currency-grouped, with one keyset page',
  })
  @ApiOkResponse({ type: FinanceAdjustmentsReportResponseDto })
  view(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Param() params: FinanceAdjustmentsReportKindParamDto,
    @Query() query: FinanceAdjustmentsReportQueryDto,
  ): Promise<FinanceAdjustmentsReportResponseDto> {
    return this.reports.view(p, params.kind, query);
  }

  @Post('exports')
  @ReadOnlySchoolExport()
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @FinanceAdjustmentsOperation('finance.export.generate')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({
    summary: 'Generate one snapshot export of a complete as-of cohort',
  })
  @ApiCreatedResponse({ type: FinanceAdjustmentsExportResponseDto })
  generate(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Body() dto: FinanceAdjustmentsGenerateExportDto,
  ): Promise<FinanceAdjustmentsExportResponseDto> {
    return this.exportsService.generate(p, dto);
  }

  @Get('exports/:id')
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @FinanceAdjustmentsOperation('finance.export.retrieve')
  @ApiOperation({
    summary:
      'Retrieve a ready export (authority, expiry and revocation revalidated)',
  })
  @ApiOkResponse({ type: FinanceAdjustmentsExportSnapshotDto })
  retrieve(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<FinanceAdjustmentsExportSnapshotDto> {
    return this.exportsService.retrieve(p, id);
  }

  @Post('exports/:id/revoke')
  @ReadOnlySchoolExport()
  @HttpCode(200)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @FinanceAdjustmentsOperation('finance.export.revoke')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({
    summary:
      'Revoke future downloads of an export (disclosed bytes are not recalled)',
  })
  @ApiOkResponse({ type: FinanceAdjustmentsExportResponseDto })
  revoke(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FinanceAdjustmentsIntentOnlyDto,
  ): Promise<FinanceAdjustmentsExportResponseDto> {
    return this.exportsService.revoke(p, id, dto);
  }
}
