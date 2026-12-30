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
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { mutationIdentity } from '../enrollments/enrollment-mutation-identity';
import {
  AdmissionsOperation,
  AdmissionsReleaseGuard,
} from './admissions-release.guard';
import { AdmissionsIdempotencyKeyGuard } from './admissions-idempotency-key.guard';
import { AdmissionsOfferService } from './admissions-offer.service';
import { IssueOfferDto } from './dto/issue-offer.dto';
import { AdmissionsOfferView } from './dto/admissions-command-response.dto';

/**
 * BP-ADMISSION-OFFER-ISSUE-001 route. AdmissionsReleaseGuard runs first and denies
 * with RELEASE.OPERATION.DISABLED while FIRST_SCHOOL_PORTAL_V1 does not admit the
 * row (FR-017), so this handler has no reachable success path in that profile.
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
export class AdmissionsOfferController {
  constructor(private readonly offers: AdmissionsOfferService) {}

  @Post('admissions/decisions/:id/offers')
  @HttpCode(201)
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @AdmissionsOperation('BP-ADMISSION-OFFER-ISSUE-001')
  @ApiOperation({
    summary: 'Issue a versioned admission offer from an ADMIT decision',
  })
  @ApiParam({ name: 'id', description: 'Decision id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: AdmissionsOfferView,
    description: 'Offer version issued',
  })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED (profile) or RESOURCE.NOT_FOUND (unknown or out-of-scope decision)',
  })
  @ApiResponse({
    status: 409,
    description:
      'ADMISSIONS.OFFER.DECISION_NOT_ADMIT, ADMISSIONS.OFFER.STALE_BASE, ADMISSIONS.POLICY.NOT_CONFIGURED, ADMISSIONS.APPLICATION.STATE_CONFLICT or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  @ApiResponse({
    status: 422,
    description: 'ADMISSIONS.OFFER.EXPIRY_INVALID',
  })
  issueOffer(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: IssueOfferDto,
  ) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.offers.issueOffer(tenant_id, id, dto, actorId);
  }
}
