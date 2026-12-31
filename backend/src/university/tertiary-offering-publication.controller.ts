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
import { PublishOfferingDto } from './dto/tertiary-offering-publication.dto';
import { UniversityOfferingPublicationService } from './university-offering-publication.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityTertiaryOfferingPublicationView } from './dto/university-tertiary-response.dto';

/** Route access only; the TERTIARY_OFFERING_CREATE capability is the authority. */
const OFFERING_ROUTE_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
  UserRole.DEAN,
  UserRole.DEPARTMENT_CHAIR,
  UserRole.PROGRAM_COORDINATOR,
] as const;

/**
 * TertiaryOfferingPublicationController — FR-016 / BP-BLUEPRINT-0510-001.
 * Publication needs the TERTIARY_OFFERING_CREATE capability; a department
 * title or a teaching assignment never grants it.
 */
@ApiTags('Tertiary Offerings')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/offering-publications')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryOfferingPublicationController {
  constructor(private readonly service: UniversityOfferingPublicationService) {}

  @Post()
  @Roles(...OFFERING_ROUTE_ROLES)
  @AdmitsSchoolGrant('TERTIARY_OFFERING_CREATE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Publish one offering bound to the exact catalogue, programme and period versions (FR-016)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityTertiaryOfferingPublicationView,
    description: 'Offering published or replayed',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Capability not granted or school out of scope',
  })
  @ApiResponse({
    status: 409,
    description:
      'Stale version, stale lecturer assignment, workload exceeded, reused intent or already published',
  })
  @ApiResponse({
    status: 422,
    description:
      'Unknown offering, unadmitted provider, unqualified lecturer, unconfigured workload rule or unsafe override',
  })
  publish(@Body() dto: PublishOfferingDto, @Req() req: RoleScopedRequest) {
    return this.service.publish(universityAuthorizationContext(req), dto);
  }
}
