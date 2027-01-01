import {
  Body,
  Injectable,
  type ExecutionContext,
  type CanActivate,
  Inject,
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
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import {
  FeatureDraftDto,
  FeaturePublishDto,
  FeatureQueryDto,
  FeatureVersionDto,
  FeatureVersionPageDto,
} from './dto/feature-catalogue.dto';
import { FeatureCatalogueService } from './feature-catalogue.service';
import { elevationRequired } from '../auth/web-ceremonies/ceremony-errors.helper';
import {
  TENANCY_LIFECYCLE_STEP_UP,
  type TenancyLifecycleStepUpPort,
  TenancyLifecycleAuthority,
} from './tenancy-lifecycle-authority.port';

/** Verify before recording even the roster mark, and before key reservation. */
@Injectable()
export class FeatureWriteGuard implements CanActivate {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    @Inject(TENANCY_LIFECYCLE_STEP_UP)
    private readonly elevation: TenancyLifecycleStepUpPort,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    const actor = requestGrantPrincipalId(request);
    const duty =
      context.getHandler().name === 'publish'
        ? 'saas.feature_catalog.publish'
        : 'saas.feature_catalog.draft';
    if (!(await this.elevation.hasFreshElevation(actor, duty, request)))
      throw elevationRequired();
    await this.authority.assert(actor, duty, request);
    return true;
  }
}

/** Feature 36 J111: the features a plan may name. */
@ApiTags('Tenancy Lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'LIFECYCLE.OPERATION.NOT_GRANTED or LIFECYCLE.STEP_UP.REQUIRED',
})
@Controller('platform/feature-catalogue')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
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
    return this.features.list(actor, query);
  }

  @Post()
  @UseGuards(FeatureWriteGuard)
  @ApiOperation({ summary: 'Draft a feature, or the retirement of one' })
  @ApiConflictResponse({ description: 'SAAS.FEATURE.CONFLICT' })
  @ProjectedResponse(FeatureVersionDto, { created: true })
  async draft(@Body() input: FeatureDraftDto, @Req() req: Request) {
    const actor = requestGrantPrincipalId(req);
    await this.authority.assert(actor, 'saas.feature_catalog.draft', req);
    return this.features.draft(actor, input, req);
  }

  @Post(':id/publications')
  @UseGuards(FeatureWriteGuard)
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
    return this.features.publish(actor, id, input.intent_id, req);
  }
}
