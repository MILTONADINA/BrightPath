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
  RecordBoundaryYearChoicePageDto,
} from './dto/record-boundary-choices.dto';

/** B1229-AC1: the calendar and the cohort screens choose a year from here. */
@ApiTags('Academic versions')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic/calendar-years')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ACADEMIC-CALENDAR-001', 'BP-ACADEMIC-COHORT-001')
export class AcademicCalendarYearChoicesController {
  constructor(private readonly choices: AcademicChoicesService) {}

  @Get()
  @ApiOperation({
    summary:
      'Academic years with this school’s published calendar (max 100 per page)',
  })
  @ApiOkResponse({ type: RecordBoundaryYearChoicePageDto })
  list(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: RecordBoundaryChoiceQueryDto,
  ) {
    return this.choices.years(
      requestGrantPrincipalId(req),
      requestTenantId(req),
      requestRoleScope(req),
      query,
    );
  }
}
