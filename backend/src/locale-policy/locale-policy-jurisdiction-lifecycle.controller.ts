import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiTags } from '@nestjs/swagger';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import {
  LocalePolicyApproveJurisdictionDto,
  LocalePolicyDraftJurisdictionDto,
  LocalePolicyJurisdictionDraftDto,
  LocalePolicyJurisdictionDraftPageDto,
  LocalePolicyJurisdictionPageQueryDto,
  LocalePolicyJurisdictionPublicationDto,
  LocalePolicyJurisdictionPublicationPageDto,
  LocalePolicyJurisdictionTenantPageDto,
} from './dto/locale-policy-jurisdiction-lifecycle.dto';
import { LocalePolicyAdmissionGuard } from './locale-policy-admission.guard';
import { LocalePolicyJurisdictionDutyGuard } from './locale-policy-jurisdiction-duty.guard';
import { LocalePolicyRecordPageQueryDto } from './dto/locale-policy-lifecycle-common.dto';
import { LocalePolicyJurisdictionLifecycleService } from './locale-policy-jurisdiction-lifecycle.service';
import {
  requireIntentId,
  type LocalePolicyRequest,
} from './locale-policy-request';
import {
  LocalePolicyNotFoundDoc,
  LocalePolicyRead,
  LocalePolicyWrite,
} from './locale-policy-route.decorators';

/**
 * J127 routes, relative to /api/v1 (feature 24 JP-1, JP-2). Platform control
 * plane about one tenant: no school or tenant actor reads or writes it.
 */
@ApiTags('Locale Policy')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Platform operator authority required' })
@LocalePolicyNotFoundDoc()
@Controller('platform/jurisdiction-profiles')
@UseGuards(
  LocalePolicyAdmissionGuard,
  SupabaseGuard,
  PlatformOperatorGrantGuard,
  LocalePolicyJurisdictionDutyGuard,
)
export class LocalePolicyJurisdictionLifecycleController {
  constructor(
    private readonly profiles: LocalePolicyJurisdictionLifecycleService,
  ) {}

  @Post('drafts')
  @RequireMfaProof()
  @LocalePolicyWrite(
    'LOCALE_JURISDICTION_DRAFT',
    'Draft a jurisdiction profile for one tenant',
  )
  @ProjectedResponse(LocalePolicyJurisdictionDraftDto, { created: true })
  draft(
    @Request() req: LocalePolicyRequest,
    @Body() dto: LocalePolicyDraftJurisdictionDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LocalePolicyJurisdictionDraftDto> {
    requireIntentId(key, dto.intent_id);
    return this.profiles.draft(
      requestGrantPrincipalId(req),
      dto,
      req.user?.sessionId ?? null,
    );
  }

  @Post('drafts/:id/publish')
  @RequireMfaProof()
  @LocalePolicyWrite(
    'LOCALE_JURISDICTION_PUBLISH',
    'Publish a draft made by a different operator',
  )
  @ProjectedResponse(LocalePolicyJurisdictionPublicationDto, { created: true })
  publish(
    @Request() req: LocalePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LocalePolicyApproveJurisdictionDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LocalePolicyJurisdictionPublicationDto> {
    requireIntentId(key, dto.intent_id);
    return this.profiles.publish(
      requestGrantPrincipalId(req),
      id,
      dto,
      req.user?.sessionId ?? null,
    );
  }

  @Get('tenants')
  @LocalePolicyRead(
    'LOCALE_JURISDICTION_VERSION_READ',
    'List tenants to draft for (max 100)',
  )
  @ProjectedResponse(LocalePolicyJurisdictionTenantPageDto)
  tenants(
    @Request() req: LocalePolicyRequest,
    @Query() query: LocalePolicyRecordPageQueryDto,
  ): Promise<LocalePolicyJurisdictionTenantPageDto> {
    return this.profiles.tenants(requestGrantPrincipalId(req), query);
  }

  @Get('drafts')
  @LocalePolicyRead('LOCALE_JURISDICTION_VERSION_READ', 'List drafts (max 100)')
  @ProjectedResponse(LocalePolicyJurisdictionDraftPageDto)
  drafts(
    @Request() req: LocalePolicyRequest,
    @Query() query: LocalePolicyJurisdictionPageQueryDto,
  ): Promise<LocalePolicyJurisdictionDraftPageDto> {
    return this.profiles.listDrafts(requestGrantPrincipalId(req), query);
  }

  @Get()
  @LocalePolicyRead(
    'LOCALE_JURISDICTION_VERSION_READ',
    'List publications (max 100)',
  )
  @ProjectedResponse(LocalePolicyJurisdictionPublicationPageDto)
  published(
    @Request() req: LocalePolicyRequest,
    @Query() query: LocalePolicyJurisdictionPageQueryDto,
  ): Promise<LocalePolicyJurisdictionPublicationPageDto> {
    return this.profiles.listPublished(requestGrantPrincipalId(req), query);
  }
}
