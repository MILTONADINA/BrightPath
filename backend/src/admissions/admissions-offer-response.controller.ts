import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { mutationIdentity } from '../enrollments/enrollment-mutation-identity';
import {
  AdmissionsOperation,
  AdmissionsReleaseGuard,
} from './admissions-release.guard';
import { AdmissionsIdempotencyKeyGuard } from './admissions-idempotency-key.guard';
import { AdmissionsOfferResponseService } from './admissions-offer-response.service';
import {
  AdmissionsOfferResponseViewDto,
  AdmissionsRespondOfferDto,
} from './dto/respond-offer.dto';

/**
 * BP-OFFER-RESPOND-001 route (moved here from the disabled stub in
 * AdmissionsController). AdmissionsReleaseGuard runs first and denies with
 * RELEASE.OPERATION.DISABLED while FIRST_SCHOOL_PORTAL_V1 keeps the row in list B
 * (FR-017). No staff role answers for an applicant: @SkipRoles keeps
 * authentication and the service admits only current applicant or representative
 * authority through AdmissionsRespondentAuthorityPort (deny-all binding).
 */
@ApiTags('Admissions')
@ApiBearerAuth('supabase-jwt')
@Controller()
@UseGuards(
  AdmissionsReleaseGuard,
  SupabaseGuard,
  RolesGuard,
  AdmissionsIdempotencyKeyGuard,
)
export class AdmissionsOfferResponseController {
  constructor(private readonly responses: AdmissionsOfferResponseService) {}

  @Post('admissions/offers/:id/response')
  @HttpCode(201)
  @SkipRoles()
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @AdmissionsOperation('BP-OFFER-RESPOND-001')
  @ApiOperation({
    summary: 'Accept, decline or withdraw the current admission offer',
  })
  @ApiParam({ name: 'id', description: 'Offer id', format: 'uuid' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Stable key for replaying this response',
  })
  @ApiCreatedResponse({
    description:
      'The one response of the offer (a replay with the same intent returns it)',
    type: AdmissionsOfferResponseViewDto,
  })
  @ApiResponse({
    status: 400,
    description: 'IDEMPOTENCY_KEY_REQUIRED or body validation failure',
  })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED (profile) or RESOURCE.NOT_FOUND (unknown, out-of-scope or no applicant authority)',
  })
  @ApiResponse({
    status: 409,
    description:
      'ADMISSIONS.OFFER.NOT_CURRENT, ADMISSIONS.OFFER.STALE_BASE, ADMISSIONS.OFFER_RESPONSE.CAPACITY_NOT_HELD, ADMISSIONS.APPLICATION.STATE_CONFLICT or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  respond(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdmissionsRespondOfferDto,
  ) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.responses.respond(tenant_id, id, dto, actorId);
  }
}
