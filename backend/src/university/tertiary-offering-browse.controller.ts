import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { BrowseOfferingsQueryDto } from './dto/tertiary-offering-browse.dto';
import { UniversityOfferingBrowseService } from './university-offering-browse.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityTertiaryOfferingBrowseView } from './dto/university-tertiary-response.dto';

/**
 * Route access only. A learner reads their own record; any other caller is an
 * explicitly delegated actor and needs TERTIARY_BROWSE_DELEGATE. The learner
 * surface itself is not exposed here (LB-08).
 */
const BROWSE_ROUTE_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
] as const;

/**
 * TertiaryOfferingBrowseController — FR-022 / BP-TERTIARY-OFFERING-BROWSE-001.
 * Cursor-paginated (limit <= 100), read-only and advisory.
 */
@ApiTags('Tertiary Offerings')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/offering-browse')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryOfferingBrowseController {
  constructor(private readonly service: UniversityOfferingBrowseService) {}

  @Get()
  @Roles(...BROWSE_ROUTE_ROLES)
  @ApiOperation({
    summary:
      'Browse the published offerings of a learner programme and period by policy categories (FR-022)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityTertiaryOfferingBrowseView,
    description: 'A page of published offerings',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Not delegated, school out of scope or membership revoked',
  })
  @ApiResponse({
    status: 409,
    description: 'The query changed; restart from the first page',
  })
  @ApiResponse({
    status: 422,
    description:
      'Unknown period or learner, category not selectable, or no browse policy configured',
  })
  browse(
    @Query() query: BrowseOfferingsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.browse(universityAuthorizationContext(req), query);
  }
}
