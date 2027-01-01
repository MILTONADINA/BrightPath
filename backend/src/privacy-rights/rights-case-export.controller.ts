import {
  Body,
  Controller,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ReadOnlySchoolExport } from '../common/decorators/read-only-school-export.decorator';
import {
  ApiHeader,
  ApiOperation,
  ApiProduces,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import { privacyGrants } from '../common/capabilities/privacy-rights.capabilities';
import { privacyActor } from './privacy-actor.helper';
import { IDEMPOTENCY_HEADER } from './rights-case-api-helper';
import { RightsCaseExportService } from './rights-case-export.service';
import { RightsCaseExportDeliveryService } from './rights-case-export-delivery.service';
import {
  PrivacyIssueRightsExportCapabilityDto,
  PrivacyPrepareRightsExportDto,
  PrivacyRedeemRightsExportDto,
  PrivacyRightsExportCapabilityDto,
  PrivacyRightsExportManifestDto,
} from './dto/privacy-rights-export.dto';
import { attachmentDisposition } from '../common/security-content/context-encoders.helper';
import { ReleaseOperationDisabled } from '../common/decorators/release-operation-disabled.decorator';

/**
 * Feature 83 FR-015 / US-83.8: access and portability export. The export is
 * never returned inline: prepare returns a manifest, issue returns a
 * single-use short-lived capability, redeem releases the bytes once. Grants
 * are empty (deny by default) and every adapter defaults to DISABLED.
 *
 * Issue and redeem are exempt from the shared response cache: caching would
 * persist the bearer token or the subject's bytes in idempotency_keys. Their
 * replay safety is the intent_id unique key (issue) and the single-use
 * compare-and-set consumption (redeem).
 */
@ApiTags('privacy')
@Controller('privacy')
@UseGuards(SupabaseGuard, RolesGuard)
export class RightsCaseExportController {
  constructor(
    private readonly exports: RightsCaseExportService,
    private readonly delivery: RightsCaseExportDeliveryService,
  ) {}

  @Post('rights-cases/:id/access-export')
  @ReadOnlySchoolExport()
  @HttpCode(200)
  @Roles(...privacyGrants('privacy.rights_case.export.prepare'))
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({
    summary:
      'Prepare the stable, redacted access/portability export (manifest only)',
  })
  @ApiResponse({ status: 200, type: PrivacyRightsExportManifestDto })
  @ApiResponse({ status: 404, description: 'RIGHTS.SUBJECT.UNRESOLVED' })
  @ApiResponse({
    status: 409,
    description: 'RIGHTS.CASE.TRANSITION_INVALID or RIGHTS.EXPORT.DISABLED',
  })
  prepare(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PrivacyPrepareRightsExportDto,
  ) {
    return this.exports.prepare(privacyActor(user, req), id, dto);
  }

  @Post('rights-cases/:id/access-export/capabilities')
  @ReadOnlySchoolExport()
  @SkipIdempotency()
  @Header('Cache-Control', 'private, no-store')
  @Roles(...privacyGrants('privacy.rights_case.export.issue'))
  @ApiOperation({
    summary:
      'Issue the single-use, short-lived export capability bound to requester and case',
  })
  @ApiResponse({ status: 201, type: PrivacyRightsExportCapabilityDto })
  @ApiResponse({
    status: 404,
    description:
      'RIGHTS.SUBJECT.UNRESOLVED or RIGHTS.EXPORT.CAPABILITY_INVALID',
  })
  @ApiResponse({
    status: 409,
    description: 'RIGHTS.EXPORT.DISABLED or RIGHTS.EXPORT.ISSUE_REPLAYED',
  })
  issue(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PrivacyIssueRightsExportCapabilityDto,
  ) {
    return this.exports.issue(privacyActor(user, req), id, dto);
  }

  @Post('rights-exports/redeem')
  @ReadOnlySchoolExport()
  @ReleaseOperationDisabled('privacy.rights_export.redeem')
  @HttpCode(200)
  @SkipIdempotency()
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @Roles(...privacyGrants('privacy.rights_case.export.redeem'))
  @ApiProduces('application/octet-stream')
  @ApiOperation({
    summary: 'Redeem an export capability once (the verified requester only)',
  })
  @ApiResponse({
    status: 200,
    description: 'The export bytes (attachment)',
    schema: { type: 'string', format: 'binary' },
  })
  @ApiResponse({
    status: 404,
    description:
      'RIGHTS.EXPORT.CAPABILITY_INVALID (used, expired, wrong requester)',
  })
  @ApiResponse({ status: 409, description: 'RIGHTS.EXPORT.DISABLED' })
  async redeem(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Body() dto: PrivacyRedeemRightsExportDto,
  ): Promise<StreamableFile> {
    const out = await this.delivery.redeem(privacyActor(user, req), dto);
    return new StreamableFile(out.bytes, {
      type: out.contentType,
      disposition: attachmentDisposition(
        `rights-export-${out.digest.slice(0, 16)}.json`,
      ),
    });
  }
}
