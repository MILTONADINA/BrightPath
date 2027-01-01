import {
  Body,
  Controller,
  Get,
  Injectable,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
  type CanActivate,
  type ExecutionContext,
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
import { elevationRequired } from '../auth/web-ceremonies/ceremony-errors.helper';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import {
  PriceCatalogueDraftDto,
  PriceCataloguePageDto,
  PriceCataloguePublishDto,
  PriceCatalogueQueryDto,
  PriceCatalogueVersionDto,
} from './dto/price-catalogue.dto';
import { priceCatalogueReplayView } from './price-catalogue-replay-view.helper';
import { PriceCatalogueService } from './price-catalogue.service';
import {
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
  type TenancyLifecycleStepUpPort,
} from './tenancy-lifecycle-authority.port';

/** Step-up and signed duty, before an idempotency key is reserved. */
@Injectable()
export class PriceCatalogueWriteGuard implements CanActivate {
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
        ? 'saas.price_catalog.publish'
        : 'saas.price_catalog.draft';
    if (!(await this.elevation.hasFreshElevation(actor, duty, request)))
      throw elevationRequired();
    await this.authority.assert(actor, duty, request);
    return true;
  }
}

/** J112 J113 J114: parameters, add-ons and pricing rules of a plan. */
@ApiTags('Tenancy Lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'LIFECYCLE.OPERATION.NOT_GRANTED or LIFECYCLE.STEP_UP.REQUIRED',
})
@Controller('platform/price-catalogue')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class PriceCatalogueController {
  constructor(private readonly catalogue: PriceCatalogueService) {}

  @Get()
  @ApiOperation({ summary: 'List versions of one kind by cursor' })
  @ProjectedResponse(PriceCataloguePageDto)
  async list(@Query() query: PriceCatalogueQueryDto, @Req() req: Request) {
    return this.catalogue.list(requestGrantPrincipalId(req), query);
  }

  @Post()
  @UseGuards(PriceCatalogueWriteGuard)
  @ReplayedThrough(priceCatalogueReplayView)
  @ApiOperation({ summary: 'Draft a version, or a retirement' })
  @ApiConflictResponse({ description: 'SAAS.CATALOGUE.CONFLICT or SHAPE' })
  @ProjectedResponse(PriceCatalogueVersionDto, { created: true })
  async draft(@Body() input: PriceCatalogueDraftDto, @Req() req: Request) {
    return this.catalogue.draft(input, req);
  }

  @Post(':id/publications')
  @UseGuards(PriceCatalogueWriteGuard)
  @ReplayedThrough(priceCatalogueReplayView)
  @ApiOperation({ summary: 'Publish a draft another operator wrote' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiConflictResponse({ description: 'SAAS.CATALOGUE.CONFLICT' })
  @ProjectedResponse(PriceCatalogueVersionDto, { created: true })
  async publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: PriceCataloguePublishDto,
    @Req() req: Request,
  ) {
    return this.catalogue.publish(id, input.intent_id, req);
  }
}
