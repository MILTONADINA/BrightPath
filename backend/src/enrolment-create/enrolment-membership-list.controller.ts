import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { EnrolmentMembershipPageView } from './dto/enrolment-response.dto';
import { ListEnrolmentMembershipsQueryDto } from './dto/list-enrolment-memberships-query.dto';
import { ENROLMENT_CREATE_CAPABILITY } from './enrolment-grant-scope.helper';
import { guardedSchools } from './enrolment-guarded-schools.helper';
import { EnrolmentMembershipListService } from './enrolment-membership-list.service';

/**
 * GET /enrolment-memberships (feature 31 FR-042). The tenant comes from the
 * session and the schools from the caller's live grants, never from the query.
 */
@ApiTags('Enrolment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrolment-memberships')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability(ENROLMENT_CREATE_CAPABILITY)
export class EnrolmentMembershipListController {
  constructor(private readonly service: EnrolmentMembershipListService) {}

  @Get()
  @ApiOperation({
    summary: 'List the memberships of one cohort, across its versions',
  })
  @ApiOkResponse({ type: EnrolmentMembershipPageView })
  @ApiNotFoundResponse({
    description: 'Cohort version not found at this school',
  })
  @ProjectResponseOnto(EnrolmentMembershipPageView)
  list(
    @Query() query: ListEnrolmentMembershipsQueryDto,
    @Req() req: AuthenticatedRequest & SchoolCapabilityRequest,
  ) {
    return this.service.list(
      requireTenantId(req.user?.tenant_id),
      guardedSchools(req.organizationScope),
      query,
    );
  }
}
