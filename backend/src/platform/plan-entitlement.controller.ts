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
  PlanEntitlementDraftDto,
  PlanEntitlementPageDto,
  PlanEntitlementQueryDto,
  PlanEntitlementVersionDto,
  PlanChoicePageDto,
  PlanChoiceQueryDto,
} from './dto/plan-entitlement.dto';
import { PlatformOperatorGrantGuard } from './platform-operator-grant.guard';
import { PlanEntitlementWriteGuard } from './plan-entitlement-write.guard';
import { PlanEntitlementService } from './plan-entitlement.service';

@ApiTags('Platform Pricing')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Live operator grant required' })
@Controller('platform/plan-entitlements')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class PlanEntitlementController {
  constructor(private readonly service: PlanEntitlementService) {}

  @Get()
  @ApiOperation({
    summary: 'List entitlement drafts and publications by cursor',
  })
  @ProjectedResponse(PlanEntitlementPageDto)
  list(@Req() req: Request, @Query() query: PlanEntitlementQueryDto) {
    return this.service.list(requestGrantPrincipalId(req), query);
  }

  @Get('choices')
  @ApiOperation({ summary: 'Active plan tiers or feature catalogue choices' })
  @ProjectedResponse(PlanChoicePageDto)
  choices(@Req() req: Request, @Query() query: PlanChoiceQueryDto) {
    return this.service.choices(requestGrantPrincipalId(req), query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Read one entitlement draft and its publication' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ProjectedResponse(PlanEntitlementVersionDto)
  read(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.read(requestGrantPrincipalId(req), id);
  }

  @Post()
  @RequireMfaProof()
  @UseGuards(PlanEntitlementWriteGuard)
  @ApiOperation({ summary: 'Draft a feature for an existing plan tier' })
  @ApiConflictResponse({
    description: 'Unavailable catalogue or intent conflict',
  })
  @ProjectedResponse(PlanEntitlementVersionDto, { created: true })
  draft(@Req() req: Request, @Body() input: PlanEntitlementDraftDto) {
    return this.service.draft(
      requestGrantPrincipalId(req),
      input,
      (req.user as { sessionId?: string } | undefined)?.sessionId,
    );
  }

  @Post(':id/publish')
  @RequireMfaProof()
  @UseGuards(PlanEntitlementWriteGuard)
  @ApiOperation({ summary: 'Publish another operator’s entitlement draft' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiConflictResponse({ description: 'Stale draft or intent conflict' })
  @ProjectedResponse(PlanEntitlementVersionDto, { created: true })
  publish(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: PriceListApproveDto,
  ) {
    return this.service.publish(
      requestGrantPrincipalId(req),
      id,
      input.intent_id,
      (req.user as { sessionId?: string } | undefined)?.sessionId,
    );
  }
}
