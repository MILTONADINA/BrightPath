import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  JoinWaitlistDto,
  OfferReleasedSeatDto,
} from './dto/tertiary-waitlist.dto';
import { UniversityWaitlistJoinService } from './university-waitlist-join.service';
import { UniversityWaitlistOfferService } from './university-waitlist-offer.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import {
  UniversityTertiaryWaitlistJoinView,
  UniversityTertiaryWaitlistOfferView,
} from './dto/university-tertiary-registration-response.dto';

/** Route access only; the TERTIARY_WAITLIST_MANAGE capability is the authority. */
const WAITLIST_ROUTE_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
] as const;

/**
 * UniversityTertiaryWaitlistController — FR-015 / BP-BLUEPRINT-0509-001. A separate
 * operation, disabled until a waitlist policy version is configured. An offer
 * never enrols a learner.
 */
@ApiTags('Tertiary Registration')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/waitlist')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...WAITLIST_ROUTE_ROLES)
export class UniversityTertiaryWaitlistController {
  constructor(
    private readonly joins: UniversityWaitlistJoinService,
    private readonly offers: UniversityWaitlistOfferService,
  ) {}

  @AdmitsSchoolGrant('TERTIARY_WAITLIST_MANAGE')
  @Post('positions')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Place a learner at an explicit rank on an offering waitlist (FR-015)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityTertiaryWaitlistJoinView,
    description: 'Placed or replayed',
  })
  @ApiResponse({
    status: 403,
    description: 'Capability or school scope refused',
  })
  @ApiResponse({
    status: 409,
    description:
      'Waitlist disabled, rank or learner already placed, or reused intent',
  })
  @ApiResponse({
    status: 422,
    description: 'Unpublished offering or unknown learner',
  })
  join(@Body() dto: JoinWaitlistDto, @Req() req: RoleScopedRequest) {
    return this.joins.join(universityAuthorizationContext(req), dto);
  }

  @AdmitsSchoolGrant('TERTIARY_WAITLIST_MANAGE')
  @Post('offers')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Create at most one time-bound offer for a released seat; nobody is enrolled (FR-015)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityTertiaryWaitlistOfferView,
    description: 'Offer created, replayed or none eligible',
  })
  @ApiResponse({
    status: 403,
    description: 'Capability or school scope refused',
  })
  @ApiResponse({
    status: 409,
    description: 'Waitlist disabled or concurrent change',
  })
  @ApiResponse({
    status: 422,
    description: 'Unpublished offering or release not found',
  })
  offer(@Body() dto: OfferReleasedSeatDto, @Req() req: RoleScopedRequest) {
    return this.offers.offer(universityAuthorizationContext(req), dto);
  }
}
