import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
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
import { Throttle } from '@nestjs/throttler';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  RespondWaitlistOfferDto,
  WaitlistOfferResponseResultDto,
} from './dto/tertiary-waitlist.dto';
import { UniversityWaitlistResponseService } from './university-waitlist-response.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';

/**
 * Route access only. A learner may answer only their own offer; anyone else needs
 * the TERTIARY_WAITLIST_MANAGE capability for the school (deny-by-default).
 */
const WAITLIST_RESPONSE_ROUTE_ROLES = [
  UserRole.STUDENT,
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
] as const;

/**
 * TertiaryWaitlistResponseController — FR-015 / US-88.7 / BP-BLUEPRINT-0509-001.
 * POST /tertiary/waitlist/offers/:offerId/response accepts or declines one open
 * offer. Online-only; nobody is enrolled or reserved by a response.
 */
@ApiTags('Tertiary Registration')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/waitlist')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...WAITLIST_RESPONSE_ROUTE_ROLES)
export class TertiaryWaitlistResponseController {
  constructor(private readonly responses: UniversityWaitlistResponseService) {}

  @AdmitsSchoolGrant('TERTIARY_WAITLIST_MANAGE')
  @Post('offers/:offerId/response')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Accept or decline one open waitlist offer before it expires; nobody is enrolled (FR-015)',
  })
  @ApiParam({ name: 'offerId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Response recorded or replayed',
    type: WaitlistOfferResponseResultDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Wrong learner, capability or school scope refused',
  })
  @ApiResponse({ status: 404, description: 'Offer not found in this school' })
  @ApiResponse({
    status: 409,
    description:
      'Offer expired, already answered, eligibility changed, waitlist disabled, reused intent or concurrent change',
  })
  @ApiResponse({ status: 422, description: 'Offering not published' })
  @ApiResponse({ status: 429, description: 'Too many responses; retry later' })
  respond(
    @Param('offerId', new ParseUUIDPipe()) offerId: string,
    @Body() dto: RespondWaitlistOfferDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.responses.respond(
      universityAuthorizationContext(req),
      offerId,
      dto,
    );
  }
}
