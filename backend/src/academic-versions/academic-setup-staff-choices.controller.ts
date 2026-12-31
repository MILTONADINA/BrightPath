import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { AcademicSetupReadsService } from './academic-setup-reads.service';
import {
  AcademicStaffChoicePageDto,
  AcademicStaffChoiceQueryDto,
} from './dto/academic-setup-reads.dto';

/** Feature 31 FR-001.b: who a teaching assignment may name. */
@ApiTags('Academic versions')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@Controller('academic/staff-choices')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ACADEMIC-ASSIGNMENT-001')
export class AcademicSetupStaffChoicesController {
  constructor(private readonly reads: AcademicSetupReadsService) {}

  @Get()
  @ProjectResponseOnto(AcademicStaffChoicePageDto)
  @ApiOperation({
    summary: 'Staff of this school to assign, by name (max 100 per page)',
  })
  @ApiOkResponse({ type: AcademicStaffChoicePageDto })
  list(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: AcademicStaffChoiceQueryDto,
  ) {
    return this.reads.staffChoices(
      {
        actorId: requestActorId(req),
        tenantId: requestTenantId(req),
        scope: requestRoleScope(req),
      },
      query,
    );
  }
}
