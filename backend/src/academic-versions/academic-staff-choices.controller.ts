import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  requestGrantPrincipalId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { AcademicChoicesService } from './academic-choices.service';
import {
  RecordBoundaryChoiceQueryDto,
  RecordBoundaryStaffChoicePageDto,
} from './dto/record-boundary-choices.dto';

/** B1229-AC2: the teaching assignment screen chooses a staff member from here. */
@ApiTags('Academic versions')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic/assignments')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ACADEMIC-ASSIGNMENT-001')
export class AcademicStaffChoicesController {
  constructor(private readonly choices: AcademicChoicesService) {}

  @Get('staff-choices')
  @ApiOperation({
    summary:
      'This school’s staff as id, staff number and name (max 100 per page)',
  })
  @ApiOkResponse({ type: RecordBoundaryStaffChoicePageDto })
  list(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: RecordBoundaryChoiceQueryDto,
  ) {
    return this.choices.staff(
      requestGrantPrincipalId(req),
      requestTenantId(req),
      requestRoleScope(req),
      query,
    );
  }
}
