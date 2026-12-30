import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Req,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import {
  MintRetrievalCapabilityDto,
  RecordTranscriptCustodyDto,
} from './dto/transcript-retrieval.dto';
import { TranscriptRetrievalService } from './transcript-retrieval.service';
import { TranscriptCustodyService } from './transcript-custody.service';
import { attachmentDisposition } from '../common/security-content/context-encoders.helper';
import { ReleaseOperationDisabled } from '../common/decorators/release-operation-disabled.decorator';
import {
  TranscriptCustodyRecordResponseDto,
  TranscriptRetrievalCapabilityResponseDto,
} from './dto/transcript-retrieval-response.dto';

/**
 * FR-019 (BP-BLUEPRINT-0588-001): mint a short-lived capability for one issuance, download
 * the exact bytes with it, and record a physical handover. The capability is bound to the
 * user who minted it; any other holder gets the same 404 as an unknown token.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/transcript-issuances')
@UseGuards(SupabaseGuard, RolesGuard)
export class TranscriptRetrievalController {
  constructor(
    private readonly retrieval: TranscriptRetrievalService,
    private readonly custody: TranscriptCustodyService,
  ) {}

  @Post(':id/capabilities')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.EXAM_OFFICER)
  @ApiOperation({
    summary:
      'Mint a short-lived (5 minutes, never past retention) download capability for one issuance; the token is returned once, and the notice carries no transcript',
  })
  @ApiCreatedResponse({ type: TranscriptRetrievalCapabilityResponseDto })
  mint(
    @Param('id') issuanceId: string,
    @Body() dto: MintRetrievalCapabilityDto,
    @Req() req: RoleScopedRequest,
  ): Promise<TranscriptRetrievalCapabilityResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.retrieval.mintCapability(
      tenantId,
      req.user.sub,
      issuanceId,
      dto.intent_id,
    );
  }

  @Get(':id/download')
  @ReleaseOperationDisabled('transcript.download')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.EXAM_OFFICER)
  @ApiOperation({
    summary:
      'Download the exact issued bytes through the X-Transcript-Capability header; 404 for any non-matching token, 410 after retention',
  })
  @ApiProduces('application/json')
  @ApiOkResponse({
    description: 'The exact stored issuance bytes (attachment)',
    schema: { type: 'string', format: 'binary' },
  })
  async download(
    @Param('id') issuanceId: string,
    @Headers('x-transcript-capability') token: string | undefined,
    @Req() req: RoleScopedRequest,
  ): Promise<StreamableFile> {
    const tenantId = requireTenantId(req.user.tenant_id);
    const bytes = await this.retrieval.download(
      tenantId,
      req.user.sub,
      issuanceId,
      token,
    );
    return new StreamableFile(bytes, {
      type: 'application/json',
      disposition: attachmentDisposition('transcript-issuance.json'),
    });
  }

  @Post(':id/custody')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Record the physical handover of an issued transcript (append-only custody and receipt row)',
  })
  @ApiCreatedResponse({ type: TranscriptCustodyRecordResponseDto })
  recordCustody(
    @Param('id') issuanceId: string,
    @Body() dto: RecordTranscriptCustodyDto,
    @Req() req: RoleScopedRequest,
  ): Promise<TranscriptCustodyRecordResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.custody.recordPhysicalIssue(
      tenantId,
      req.user.sub,
      issuanceId,
      dto,
    );
  }
}
