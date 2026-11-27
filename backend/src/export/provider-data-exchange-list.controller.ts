import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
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
  ProviderDataExchangeExportSnapshotPageDto,
  ProviderDataExchangeListQueryDto,
  ProviderDataExchangeRecipientPageDto,
  ProviderDataExchangeSubmissionPageDto,
} from './dto/provider-data-exchange-list.dto';
import { ProviderDataExchangeListService } from './provider-data-exchange-list.service';
import {
  ApiListExportSnapshotsOk,
  ApiListRecipientsOk,
  ApiListSubmissionsOk,
} from './provider-data-exchange-import.swagger';

const roles = (req: AuthenticatedRequest): string[] =>
  req.authorizedRoles ?? req.userRoles ?? [];

/**
 * Feature 74 US-74.1 / FR-004 list reads for the "Exports and submissions"
 * view. Each read needs its deny-by-default capability; pages hold at most 100.
 */
@ApiTags('Provider data exchange')
@ApiBearerAuth('supabase-jwt')
@Throttle({ medium: { limit: 10, ttl: 60_000 } })
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'Missing capability (CAPABILITY_REQUIRED)',
})
@Controller('exchange')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class ProviderDataExchangeListController {
  constructor(private readonly lists: ProviderDataExchangeListService) {}

  @Get('recipients')
  @ApiListRecipientsOk()
  recipients(
    @Req() req: AuthenticatedRequest,
    @Query() query: ProviderDataExchangeListQueryDto,
  ): Promise<ProviderDataExchangeRecipientPageDto> {
    return this.lists.recipients(
      requestActorId(req),
      requestTenantId(req),
      roles(req),
      query,
    );
  }

  @Get('submissions')
  @ApiListSubmissionsOk()
  submissions(
    @Req() req: AuthenticatedRequest,
    @Query() query: ProviderDataExchangeListQueryDto,
  ): Promise<ProviderDataExchangeSubmissionPageDto> {
    return this.lists.submissions(
      requestActorId(req),
      requestTenantId(req),
      roles(req),
      query,
    );
  }

  @Get('export-snapshots')
  @ApiListExportSnapshotsOk()
  exportSnapshots(
    @Req() req: AuthenticatedRequest,
    @Query() query: ProviderDataExchangeListQueryDto,
  ): Promise<ProviderDataExchangeExportSnapshotPageDto> {
    return this.lists.exportSnapshots(
      requestActorId(req),
      requestTenantId(req),
      roles(req),
      query,
    );
  }
}
