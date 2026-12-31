import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ProjectedResponse } from '../common/validation/response-projection';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import {
  CreatePlanAddonDto,
  CreatePlanFeatureDto,
  CreatePlanParameterDto,
  CreatePlanPricingRuleDto,
  PlanCatalogueEntryDto,
} from './dto/plan-catalogue.dto';
import { PlanCatalogueService } from './plan-catalogue.service';

/** PLC-1: the live platform-operator grant is the whole authority. */
@ApiTags('Platform Plan Catalogue')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Platform operator authority required' })
@ApiConflictResponse({ description: 'The id or key holds other content' })
@Controller('platform/plan-catalogue')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
@SkipRoles()
export class PlanCatalogueController {
  constructor(private readonly catalogue: PlanCatalogueService) {}

  @Post('features')
  @ProjectedResponse(PlanCatalogueEntryDto, { created: true })
  feature(
    @Body() dto: CreatePlanFeatureDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<PlanCatalogueEntryDto> {
    return this.catalogue.createFeature(dto, req.user.sub);
  }

  @Post('parameters')
  @ProjectedResponse(PlanCatalogueEntryDto, { created: true })
  parameter(
    @Body() dto: CreatePlanParameterDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<PlanCatalogueEntryDto> {
    return this.catalogue.createParameter(dto, req.user.sub);
  }

  @Post('addons')
  @ProjectedResponse(PlanCatalogueEntryDto, { created: true })
  addon(
    @Body() dto: CreatePlanAddonDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<PlanCatalogueEntryDto> {
    return this.catalogue.createAddon(dto, req.user.sub);
  }

  @Post('pricing-rules')
  @ProjectedResponse(PlanCatalogueEntryDto, { created: true })
  pricingRule(
    @Body() dto: CreatePlanPricingRuleDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<PlanCatalogueEntryDto> {
    return this.catalogue.createPricingRule(dto, req.user.sub);
  }
}
