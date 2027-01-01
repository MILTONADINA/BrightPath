import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestActorId, requestTenantId } from '../common/request-identity';
import {
  ProviderDataExchangeCreateExportSnapshotDto,
  ProviderDataExchangeRecordReceiptDto,
  ProviderDataExchangeRegisterRecipientDto,
  ProviderDataExchangeSubmitDto,
} from './dto/provider-data-exchange.dto';
import { ProviderDataExchangeExportService } from './provider-data-exchange-export.service';
import { ProviderDataExchangeReceiptService } from './provider-data-exchange-receipt.service';
import { ProviderDataExchangeRecipientService } from './provider-data-exchange-recipient.service';
import { ProviderDataExchangeSubmissionService } from './provider-data-exchange-submission.service';
import {
  ApiCreateExportSnapshotCreated,
  ApiGetSubmissionOk,
  ApiRecordReceiptCreated,
  ApiRegisterRecipientCreated,
  ApiSubmitExchangeCreated,
} from './provider-data-exchange.swagger';
import {
  ProviderDataExchangeExportSnapshotViewDto as SnapshotView,
  ProviderDataExchangeRecipientViewDto as RecipientView,
} from './dto/provider-data-exchange-list.dto';
import {
  ProviderDataExchangeReceiptViewDto as ReceiptView,
  ProviderDataExchangeSubmissionDetailDto as SubmissionDetail,
} from './dto/provider-data-exchange-response.dto';
import { SchoolDataExport } from '../common/decorators/school-data-export.decorator';

const roles = (req: AuthenticatedRequest): string[] =>
  req.authorizedRoles ?? req.userRoles ?? [];

/**
 * Feature 74: regulator/accounting exchange and manual-export disclosure
 * (BP-BLUEPRINT-0457-001, BP-BLUEPRINT-0458-001). Role rank only admits the
 * request; each operation also needs its catalogue capability, which is
 * deny-by-default until OWNER-GRANT-001. Online-only: nothing here is queued.
 */
@ApiTags('Provider data exchange')
@ApiBearerAuth('supabase-jwt')
@Throttle({ medium: { limit: 10, ttl: 60_000 } })
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'Missing capability (CAPABILITY_REQUIRED) or RECIPIENT_NOT_VERIFIED',
})
@Controller('exchange')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class ProviderDataExchangeController {
  constructor(
    private readonly recipients: ProviderDataExchangeRecipientService,
    private readonly submissions: ProviderDataExchangeSubmissionService,
    private readonly receipts: ProviderDataExchangeReceiptService,
    private readonly exports: ProviderDataExchangeExportService,
  ) {}

  @Post('recipients')
  @ApiRegisterRecipientCreated()
  registerRecipient(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ProviderDataExchangeRegisterRecipientDto,
  ): Promise<RecipientView> {
    return this.recipients.register(
      requestActorId(req),
      requestTenantId(req),
      roles(req),
      dto,
    );
  }

  @Post('submissions')
  @ApiSubmitExchangeCreated()
  submit(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ProviderDataExchangeSubmitDto,
  ): Promise<SubmissionDetail> {
    return this.submissions.submit(
      requestActorId(req),
      requestTenantId(req),
      roles(req),
      dto,
    );
  }

  @Get('submissions/:id')
  @ApiGetSubmissionOk()
  getSubmission(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SubmissionDetail> {
    return this.submissions.get(
      requestActorId(req),
      requestTenantId(req),
      roles(req),
      id,
    );
  }

  @Post('submissions/:id/receipts')
  @ApiRecordReceiptCreated()
  recordReceipt(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ProviderDataExchangeRecordReceiptDto,
  ): Promise<ReceiptView> {
    return this.receipts.record(
      requestActorId(req),
      requestTenantId(req),
      roles(req),
      id,
      dto,
    );
  }

  @Post('export-snapshots')
  @SchoolDataExport()
  @ApiCreateExportSnapshotCreated()
  createExportSnapshot(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ProviderDataExchangeCreateExportSnapshotDto,
  ): Promise<SnapshotView> {
    return this.exports.createSnapshot(
      requestActorId(req),
      requestTenantId(req),
      roles(req),
      dto,
    );
  }
}
