import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  FeatureDraftDto,
  FeaturePublishDto,
  FeatureQueryDto,
  FeatureVersionDto,
  FeatureVersionPageDto,
} from './dto/feature-catalogue.dto';
import { FeatureCatalogueService } from './feature-catalogue.service';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';

/** Feature 36 J111: the features a plan may name. */
@ApiTags('Tenancy Lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'LIFECYCLE.OPERATION.NOT_GRANTED or LIFECYCLE.STEP_UP.REQUIRED',
})
@Controller('platform/feature-catalogue')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class FeatureCatalogueController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly features: FeatureCatalogueService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List feature versions by cursor' })
  @ProjectedResponse(FeatureVersionPageDto)
  async list(@Query() query: FeatureQueryDto, @Req() req: Request) {
    const actor = requestGrantPrincipalId(req);
    // Either duty reads: the publisher must see the draft.
    await this.authority
      .assertGranted(actor, 'saas.feature_catalog.draft', req)
      .catch(() =>
        this.authority.assertGranted(
          actor,
          'saas.feature_catalog.publish',
          req,
        ),
      );
    return this.features.list(actor, query);
  }

  @Post()
  @ApiOperation({ summary: 'Draft a feature, or the retirement of one' })
  @ApiConflictResponse({ description: 'SAAS.FEATURE.CONFLICT' })
  @ProjectedResponse(FeatureVersionDto, { created: true })
  async draft(@Body() input: FeatureDraftDto, @Req() req: Request) {
    const actor = requestGrantPrincipalId(req);
    await this.authority.assert(actor, 'saas.feature_catalog.draft', req);
    return this.features.draft(actor, input);
  }

  @Post(':id/publications')
  @ApiOperation({ summary: 'Publish a draft another operator wrote' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiConflictResponse({ description: 'SAAS.FEATURE.CONFLICT' })
  @ProjectedResponse(FeatureVersionDto, { created: true })
  async publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: FeaturePublishDto,
    @Req() req: Request,
  ) {
    const actor = requestGrantPrincipalId(req);
    await this.authority.assert(actor, 'saas.feature_catalog.publish', req);
    return this.features.publish(actor, id, input.intent_id);
  }
}
