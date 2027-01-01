import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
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
import { PriceListApproveDto } from './dto/price-list.dto';
import {
  SchoolOfferDraftDto,
  SchoolOfferViewDto,
} from './dto/school-offer.dto';
import { SchoolOfferService } from './school-offer.service';

/** FR-034: a school offer priced from the approved list, by two operators. */
@ApiTags('Platform Pricing')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'LIFECYCLE.OPERATION.NOT_GRANTED' })
@Controller('platform/pricing')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
// FR-032: a replay reaches the service, which reads the authority again; the
// database applies each intent_id once. A stored response would skip that read.
@SkipIdempotency()
export class SchoolOfferController {
  constructor(private readonly offers: SchoolOfferService) {}

  @Post('schools/:schoolId/offers')
  @RequireMfaProof()
  @ApiOperation({ summary: 'Draft an offer for a school from approved prices' })
  @ApiParam({ name: 'schoolId', format: 'uuid' })
  @ProjectedResponse(SchoolOfferViewDto, { created: true })
  @ApiConflictResponse({ description: 'SAAS.OFFER.UNAVAILABLE' })
  draft(
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Body() dto: SchoolOfferDraftDto,
    @Req() req: Request,
  ) {
    return this.offers.draft(requestGrantPrincipalId(req), schoolId, dto, req);
  }

  @Post('school-offers/:offerId/approve')
  @RequireMfaProof()
  @ApiOperation({ summary: 'Approve a school offer as a second operator' })
  @ApiParam({ name: 'offerId', format: 'uuid' })
  @ProjectedResponse(SchoolOfferViewDto, { created: true })
  @ApiConflictResponse({ description: 'SAAS.OFFER.APPROVAL_CONFLICT' })
  approve(
    @Param('offerId', ParseUUIDPipe) offerId: string,
    @Body() dto: PriceListApproveDto,
    @Req() req: Request,
  ) {
    return this.offers.approve(
      requestGrantPrincipalId(req),
      offerId,
      dto.intent_id,
      req,
    );
  }
}
