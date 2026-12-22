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
  LocalePolicyApproveDraftDto,
  LocalePolicyRecordPageQueryDto,
} from './dto/locale-policy-lifecycle-common.dto';
import {
  LocalePolicyDraftSchemaVariantDto,
  LocalePolicySchemaVariantDraftDto,
  LocalePolicySchemaVariantDraftPageDto,
  LocalePolicySchemaVariantPublicationDto,
  LocalePolicySchemaVariantPublicationPageDto,
} from './dto/locale-policy-variant-lifecycle.dto';
import { LocalePolicyControlRoutes } from './locale-policy-control-routes.decorator';
import {
  requireIntentId,
  type LocalePolicyRequest,
} from './locale-policy-request';
import {
  LocalePolicyRead,
  LocalePolicyWrite,
} from './locale-policy-route.decorators';
import { LocalePolicyVariantLifecycleService } from './locale-policy-variant-lifecycle.service';

/** J126 routes, relative to /api/v1: the schema variant catalogue. */
@Controller('platform/institution-schema-variants')
@LocalePolicyControlRoutes()
export class LocalePolicyVariantLifecycleController {
  constructor(private readonly variants: LocalePolicyVariantLifecycleService) {}

  @Post('drafts')
  @LocalePolicyWrite('LOCALE_VARIANT_DRAFT', 'Draft a schema variant version')
  @ProjectedResponse(LocalePolicySchemaVariantDraftDto, { created: true })
  draft(
    @Request() req: LocalePolicyRequest,
    @Body() dto: LocalePolicyDraftSchemaVariantDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LocalePolicySchemaVariantDraftDto> {
    requireIntentId(key, dto.intent_id);
    return this.variants.draft(requireActorId(req.user?.sub), dto);
  }

  @Post('drafts/:id/publish')
  @LocalePolicyWrite(
    'LOCALE_VARIANT_PUBLISH',
    'Publish a draft made by a different operator',
  )
  @ProjectedResponse(LocalePolicySchemaVariantPublicationDto, { created: true })
  publish(
    @Request() req: LocalePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LocalePolicyApproveDraftDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LocalePolicySchemaVariantPublicationDto> {
    requireIntentId(key, dto.intent_id);
    return this.variants.publish(requireActorId(req.user?.sub), id, dto);
  }

  @Get('drafts')
  @LocalePolicyRead('LOCALE_VARIANT_VERSION_READ', 'List drafts (max 100)')
  @ProjectedResponse(LocalePolicySchemaVariantDraftPageDto)
  drafts(
    @Request() req: LocalePolicyRequest,
    @Query() query: LocalePolicyRecordPageQueryDto,
  ): Promise<LocalePolicySchemaVariantDraftPageDto> {
    return this.variants.listDrafts(requireActorId(req.user?.sub), query);
  }

  @Get()
  @LocalePolicyRead(
    'LOCALE_VARIANT_VERSION_READ',
    'List publications (max 100)',
  )
  @ProjectedResponse(LocalePolicySchemaVariantPublicationPageDto)
  published(
    @Request() req: LocalePolicyRequest,
    @Query() query: LocalePolicyRecordPageQueryDto,
  ): Promise<LocalePolicySchemaVariantPublicationPageDto> {
    return this.variants.listPublished(requireActorId(req.user?.sub), query);
  }
}
