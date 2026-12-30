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
import { AllocateSectionDto } from './dto/tertiary-section-allocation.dto';
import { UniversitySectionAllocationService } from './university-section-allocation.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityTertiarySectionAllocationView } from './dto/university-tertiary-registration-response.dto';

/**
 * Route access only; TERTIARY_SECTION_PLACE and the programme's versioned
 * placement policy are the authority. Learner-facing access (LB-08) is not
 * exposed on this route.
 */
const SECTION_ROUTE_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
  UserRole.DEAN,
  UserRole.DEPARTMENT_CHAIR,
  UserRole.PROGRAM_COORDINATOR,
] as const;

/**
 * TertiarySectionAllocationController — FR-018 / BP-BLUEPRINT-0512-001.
 * Allocates a learner to one section exactly once under the programme's
 * explicit placement policy.
 */
@ApiTags('Tertiary Offerings')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/section-allocations')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiarySectionAllocationController {
  constructor(private readonly service: UniversitySectionAllocationService) {}

  @AdmitsSchoolGrant('TERTIARY_SECTION_PLACE')
  @Post()
  @Roles(...SECTION_ROUTE_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Allocate a learner to one section exactly once under the placement policy (FR-018)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityTertiarySectionAllocationView,
    description: 'Allocated or replayed',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description:
      'Capability, school scope, learner choice denied or wrong authority',
  })
  @ApiResponse({
    status: 409,
    description: 'Policy changed, section full or reused intent',
  })
  @ApiResponse({
    status: 422,
    description:
      'Unknown learner, section or offering, or no policy configured',
  })
  allocate(@Body() dto: AllocateSectionDto, @Req() req: RoleScopedRequest) {
    return this.service.allocate(universityAuthorizationContext(req), dto);
  }
}
