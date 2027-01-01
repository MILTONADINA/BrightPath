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
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PriceListApproveDto } from '../platform-pricing/dto/price-list.dto';
import {
  PlanFeatureCatalogDraftDto,
  PlanFeatureCatalogPageDto,
  PlanFeatureCatalogQueryDto,
  PlanFeatureCatalogVersionDto,
} from './dto/plan-feature-catalog.dto';
import { PlanDuty, PlanDutyGuard } from './plan-catalogue-authority';
import { PlatformOperatorGrantGuard } from './platform-operator-grant.guard';
import { requestSessionId } from './plan-request-session';
import { PlanFeatureCatalogService } from './plan-feature-catalog.service';

@ApiTags('Platform Pricing')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Live operator grant required' })
@Controller('platform/plan-features')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard, PlanDutyGuard)
export class PlanFeatureCatalogController {
  constructor(private readonly service: PlanFeatureCatalogService) {}

  @Get()
  @ApiOperation({ summary: 'List feature list drafts by cursor' })
  @ProjectedResponse(PlanFeatureCatalogPageDto)
  list(@Req() req: Request, @Query() query: PlanFeatureCatalogQueryDto) {
    return this.service.list(requestGrantPrincipalId(req), query);
  }

  @Post()
  @RequireMfaProof()
  @PlanDuty('saas.catalog.manage')
  @ApiOperation({ summary: 'Draft a plan feature list entry' })
  @ApiConflictResponse({ description: 'Intent conflict' })
  @ProjectedResponse(PlanFeatureCatalogVersionDto, { created: true })
  draft(@Req() req: Request, @Body() input: PlanFeatureCatalogDraftDto) {
    return this.service.draft(
      requestGrantPrincipalId(req),
      input,
      requestSessionId(req),
    );
  }

  @Post(':id/publish')
  @RequireMfaProof()
  @PlanDuty('saas.catalog.approve')
  @ApiOperation({ summary: 'Publish another operator’s feature draft' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiConflictResponse({ description: 'Superseded draft or intent conflict' })
  @ProjectedResponse(PlanFeatureCatalogVersionDto, { created: true })
  publish(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: PriceListApproveDto,
  ) {
    return this.service.publish(
      requestGrantPrincipalId(req),
      id,
      input.intent_id,
      requestSessionId(req),
    );
  }
}
