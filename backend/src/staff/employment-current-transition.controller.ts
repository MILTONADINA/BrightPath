import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { ProjectedResponse } from '../common/validation/response-projection';
import { CurrentEmploymentTransitionResponseDto } from './dto/employment-current-transition.dto';
import { EmploymentCurrentTransitionService } from './employment-current-transition.service';

/**
 * Feature 16 "Staff detail" (J082). No `@Roles()` on purpose: the role door
 * refuses everyone, so only the stored school grant admits (FR-072c).
 */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class EmploymentCurrentTransitionController {
  constructor(private readonly reads: EmploymentCurrentTransitionService) {}

  @Get(':id/employment-transitions/current')
  @AdmitsSchoolGrant('employment.exit.read')
  @ApiOperation({ summary: 'Read the current employment transition' })
  @ProjectedResponse(CurrentEmploymentTransitionResponseDto)
  @ApiNotFoundResponse({ description: 'Staff member not found' })
  current(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reads.current(
      requireTenantId(req.tenantId),
      req.organizationScope?.organizationIds ?? [],
      id,
    );
  }
}
