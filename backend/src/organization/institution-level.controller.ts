import { Body, Controller, Put, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  InstitutionLevelResponseDto,
  SetInstitutionLevelDto,
} from './dto/institution-level.dto';
import { InstitutionLevelService } from './institution-level.service';

/**
 * Feature 30 FR-096. Admitted by the role-grant store only (the school
 * administrator holds the capability); no user_roles label is read.
 */
@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('organization/institution-level')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ACADEMIC-LEVEL-001')
export class InstitutionLevelController {
  constructor(private readonly levels: InstitutionLevelService) {}

  @Put()
  @ApiOperation({
    summary:
      'Set the unset institution level of one school (same value replays)',
  })
  @ApiOkResponse({ type: InstitutionLevelResponseDto })
  @ApiResponse({ status: 404, description: 'School not found' })
  @ApiResponse({
    status: 409,
    description: 'RESOURCE.ALREADY_EXISTS: another level is already set',
  })
  set(
    @Req() req: SchoolCapabilityRequest,
    @Body() dto: SetInstitutionLevelDto,
  ) {
    return this.levels.set(
      {
        tenantId: requireTenantId(req.user?.tenant_id),
        userId: requireActorId(req.user?.sub),
        // The guard refused any named school outside the granted ones.
        organizationId: dto.organization_id.toLowerCase(),
      },
      dto,
    );
  }
}
