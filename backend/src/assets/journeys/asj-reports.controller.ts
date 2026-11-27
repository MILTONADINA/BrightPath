import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { AssetJourneyAdmissionGuard } from './asj-admission.guard';
import {
  AssetJourneyMutation,
  AssetJourneyRead,
  SCAN_BATCH_LIMIT,
} from './asj-decorators';
import { AssetJourneyReportsService } from './asj-reports.service';
import { AssetJourneyCustodyReportService } from './asj-reports-custody.service';
import { assertReportFieldsAuthorized } from './asj-reports-identity.helper';
import { denyStockReport } from './asj-reports-stock.helper';
import { AssetJourneyScanIntentsService } from './asj-scan-intents.service';
import { AssetJourneyReportQueryDto } from './dto/asj-reports.dto';
import { AssetJourneyCustodyReportDto } from './dto/asj-reports-custody.dto';
import { AssetJourneyScanBatchDto } from './dto/asj-scan.dto';

type AuthedRequest = { user: { sub: string } };

/** Feature 58 reports and offline scan intents (FR-010, FR-013, US-58.5/6). */
@ApiTags('Asset journeys')
@ApiBearerAuth('supabase-jwt')
@Controller('assets')
@UseGuards(SupabaseGuard, AssetJourneyAdmissionGuard)
export class AssetJourneyReportsController {
  constructor(
    private readonly reports: AssetJourneyReportsService,
    private readonly custodyReports: AssetJourneyCustodyReportService,
    private readonly scans: AssetJourneyScanIntentsService,
  ) {}

  @Get('reports/register')
  @AssetJourneyRead('asset.report.register')
  @ApiOperation({ summary: 'As-of asset register with completeness' })
  @ApiResponse({ status: 200, description: 'Cohort, completeness and keyset page' })
  @ApiResponse({ status: 403, description: 'ASSET.REPORT.IDENTITY_FIELD_DENIED: identity field without capability' })
  register(@Query() query: AssetJourneyReportQueryDto, @Request() req: AuthedRequest) {
    return this.reports.register(req.user.sub, query);
  }

  @Get('reports/valuation')
  @AssetJourneyRead('asset.report.valuation')
  @ApiOperation({ summary: 'Per-currency valuation; policy-missing rows explicit' })
  @ApiResponse({ status: 200, description: 'Currency partitions, never summed across currencies' })
  valuation(@Query() query: AssetJourneyReportQueryDto, @Request() req: AuthedRequest) {
    return this.reports.valuation(req.user.sub, query);
  }

  @Get('reports/maintenance')
  @AssetJourneyRead('asset.report.maintenance')
  @ApiOperation({ summary: 'Assets out of service (maintenance cohort)' })
  @ApiResponse({ status: 200, description: 'Keyset page' })
  maintenance(@Query() query: AssetJourneyReportQueryDto, @Request() req: AuthedRequest) {
    return this.reports.maintenance(req.user.sub, query);
  }

  @Get('reports/missing')
  @AssetJourneyRead('asset.report.missing')
  @ApiOperation({ summary: 'Missing-asset investigation cohort' })
  @ApiResponse({ status: 200, description: 'Keyset page' })
  missing(@Query() query: AssetJourneyReportQueryDto, @Request() req: AuthedRequest) {
    return this.reports.missing(req.user.sub, query);
  }

  @Get('reports/custody')
  @AssetJourneyRead('asset.report.custody')
  @ApiOperation({ summary: 'As-of custody/location/holder-reference cohort (minimum necessary)' })
  @ApiResponse({ status: 200, type: AssetJourneyCustodyReportDto, description: 'Holder references only' })
  @ApiResponse({ status: 403, description: 'ASSET.REPORT.IDENTITY_FIELD_DENIED: identity field without capability' })
  custody(@Query() query: AssetJourneyReportQueryDto, @Request() req: AuthedRequest) {
    return this.custodyReports.custody(req.user.sub, query);
  }

  @Get('reports/stock')
  @AssetJourneyRead('asset.report.stock')
  @ApiOperation({ summary: 'Stock/lot/expiry/reservation/variance report (disabled: Feature 59 ledger absent)' })
  @ApiResponse({ status: 422, description: 'ASSET.REPORT.DEPENDENCY_MISSING: names the Feature 59 dependency; no read' })
  stock(@Query() query: AssetJourneyReportQueryDto): never {
    assertReportFieldsAuthorized(query.fields);
    return denyStockReport();
  }

  @Post('scan-intents')
  @AssetJourneyMutation('asset.scan.intents', SCAN_BATCH_LIMIT)
  @ApiOperation({ summary: 'Replay a batch of typed offline scan intents' })
  @ApiResponse({ status: 201, description: 'Per-item APPLIED/DUPLICATE/CONFLICT/STALE_CUSTODY/UNSUPPORTED_VERSION' })
  @ApiResponse({ status: 413, description: 'More than 100 items or 20 KB; no partial effect' })
  scan(@Body() dto: AssetJourneyScanBatchDto, @Request() req: AuthedRequest) {
    return this.scans.ingest(req.user.sub, dto);
  }
}
