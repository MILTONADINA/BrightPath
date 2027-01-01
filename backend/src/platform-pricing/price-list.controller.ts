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
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import {
  PriceListDraftDto,
  PriceListInForceDto,
  PriceListPageDto,
  PriceListQueryDto,
  PriceListVersionApproveDto,
  PriceListVersionDto,
} from './dto/price-list.dto';
import { PriceListService } from './price-list.service';

/** FR-031: the price list lifecycle. Platform control plane, operators only. */
@ApiTags('Platform Pricing')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'LIFECYCLE.OPERATION.NOT_GRANTED' })
@Controller('platform/pricing/versions')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
// FR-032: a replay reaches the service, which reads the authority again; the
// database applies each intent_id once. A stored response would skip that read.
@SkipIdempotency()
export class PriceListController {
  constructor(private readonly lists: PriceListService) {}

  @Get()
  @ApiOperation({ summary: 'List price versions and drafts (keyset, max 100)' })
  @ProjectedResponse(PriceListPageDto)
  list(@Query() query: PriceListQueryDto, @Req() req: Request) {
    return this.lists.list(requestGrantPrincipalId(req), query);
  }

  @Get('in-force')
  @ApiOperation({ summary: 'Read the approved versions in force now' })
  @ProjectedResponse(PriceListInForceDto)
  inForce(@Req() req: Request) {
    return this.lists.inForce(requestGrantPrincipalId(req));
  }

  @Post()
  @RequireMfaProof()
  @ApiOperation({ summary: 'Draft a price version (not in force)' })
  @ProjectedResponse(PriceListVersionDto, { created: true })
  @ApiConflictResponse({ description: 'LIFECYCLE.INTENT.CONFLICT' })
  draft(@Body() dto: PriceListDraftDto, @Req() req: Request) {
    return this.lists.draft(requestGrantPrincipalId(req), dto, req);
  }

  @Post(':draftId/approve')
  @RequireMfaProof()
  @ApiOperation({ summary: 'Approve a draft as a second operator' })
  @ApiParam({ name: 'draftId', format: 'uuid' })
  @ProjectedResponse(PriceListVersionDto, { created: true })
  @ApiConflictResponse({ description: 'SAAS.OFFER.APPROVAL_CONFLICT' })
  approve(
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: PriceListVersionApproveDto,
    @Req() req: Request,
  ) {
    return this.lists.approve(
      requestGrantPrincipalId(req),
      draftId,
      dto.intent_id,
      dto.supersedes_version_ids,
      req,
    );
  }
}
