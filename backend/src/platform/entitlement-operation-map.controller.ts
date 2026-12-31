import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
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
  OperationMapChoiceQueryDto,
  OperationMapDetailDto,
  OperationMapDraftDto,
  OperationMapPageDto,
  OperationMapQueryDto,
} from './dto/entitlement-operation-map.dto';
import { PlanChoicePageDto } from './dto/plan-entitlement.dto';
import { EntitlementOperationMapService } from './entitlement-operation-map.service';
import { PlatformOperatorGrantGuard } from './platform-operator-grant.guard';

@ApiTags('Platform Pricing')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Live operator grant required' })
@Controller('platform/entitlement-operation-maps')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class EntitlementOperationMapController {
  constructor(private readonly service: EntitlementOperationMapService) {}

  @Get()
  @ApiOperation({ summary: 'List operation map versions by cursor' })
  @ProjectedResponse(OperationMapPageDto)
  list(@Req() req: Request, @Query() query: OperationMapQueryDto) {
    return this.service.list(requestGrantPrincipalId(req), query);
  }

  @Get('choices')
  @ApiOperation({ summary: 'Plan features or catalogue operations to pick' })
  @ProjectedResponse(PlanChoicePageDto)
  choices(@Req() req: Request, @Query() query: OperationMapChoiceQueryDto) {
    return this.service.choices(requestGrantPrincipalId(req), query);
  }

  @Get(':version')
  @ApiOperation({ summary: 'Read one operation map version' })
  @ApiParam({ name: 'version', type: Number })
  @ProjectedResponse(OperationMapDetailDto)
  read(@Req() req: Request, @Param('version', ParseIntPipe) version: number) {
    return this.service.read(requestGrantPrincipalId(req), version);
  }

  @Post()
  @RequireMfaProof()
  @ApiOperation({ summary: 'Draft a new operation map version' })
  @ApiConflictResponse({
    description: 'Unlisted feature or operation, or intent conflict',
  })
  @ProjectedResponse(OperationMapDetailDto, { created: true })
  draft(@Req() req: Request, @Body() input: OperationMapDraftDto) {
    return this.service.draft(requestGrantPrincipalId(req), input);
  }

  @Post(':version/publish')
  @RequireMfaProof()
  @ApiOperation({ summary: 'Publish another operator’s operation map draft' })
  @ApiParam({ name: 'version', type: Number })
  @ApiConflictResponse({ description: 'Already published or intent conflict' })
  @ProjectedResponse(OperationMapDetailDto, { created: true })
  publish(
    @Req() req: Request,
    @Param('version', ParseIntPipe) version: number,
    @Body() input: PriceListApproveDto,
  ) {
    return this.service.publish(
      requestGrantPrincipalId(req),
      version,
      input.intent_id,
    );
  }
}
