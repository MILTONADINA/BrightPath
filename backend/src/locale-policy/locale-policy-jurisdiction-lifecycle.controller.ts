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
} from '@nestjs/common';
import { ProjectedResponse } from '../common/validation/response-projection';
import { requireActorId } from '../common/require-actor-id';
import {
  LocalePolicyApproveJurisdictionDto,
  LocalePolicyDraftJurisdictionDto,
  LocalePolicyJurisdictionDraftDto,
  LocalePolicyJurisdictionDraftPageDto,
  LocalePolicyJurisdictionPageQueryDto,
  LocalePolicyJurisdictionPublicationDto,
  LocalePolicyJurisdictionPublicationPageDto,
} from './dto/locale-policy-jurisdiction-lifecycle.dto';
import { LocalePolicyControlRoutes } from './locale-policy-control-routes.decorator';
import { LocalePolicyJurisdictionLifecycleService } from './locale-policy-jurisdiction-lifecycle.service';
import {
  requireIntentId,
  type LocalePolicyRequest,
} from './locale-policy-request';
import {
  LocalePolicyRead,
  LocalePolicyWrite,
} from './locale-policy-route.decorators';

/** J127 routes, relative to /api/v1: jurisdiction profiles of one tenant. */
@Controller('platform/jurisdiction-profiles')
@LocalePolicyControlRoutes()
export class LocalePolicyJurisdictionLifecycleController {
  constructor(
    private readonly profiles: LocalePolicyJurisdictionLifecycleService,
  ) {}

  @Post('drafts')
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
    return this.profiles.draft(requireActorId(req.user?.sub), dto);
  }

  @Post('drafts/:id/publish')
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
    return this.profiles.publish(requireActorId(req.user?.sub), id, dto);
  }

  @Get('drafts')
  @LocalePolicyRead(
    'LOCALE_JURISDICTION_VERSION_READ',
    "List one tenant's drafts (max 100)",
  )
  @ProjectedResponse(LocalePolicyJurisdictionDraftPageDto)
  drafts(
    @Request() req: LocalePolicyRequest,
    @Query() query: LocalePolicyJurisdictionPageQueryDto,
  ): Promise<LocalePolicyJurisdictionDraftPageDto> {
    return this.profiles.listDrafts(requireActorId(req.user?.sub), query);
  }

  @Get()
  @LocalePolicyRead(
    'LOCALE_JURISDICTION_VERSION_READ',
    "List one tenant's publications (max 100)",
  )
  @ProjectedResponse(LocalePolicyJurisdictionPublicationPageDto)
  published(
    @Request() req: LocalePolicyRequest,
    @Query() query: LocalePolicyJurisdictionPageQueryDto,
  ): Promise<LocalePolicyJurisdictionPublicationPageDto> {
    return this.profiles.listPublished(requireActorId(req.user?.sub), query);
  }
}
