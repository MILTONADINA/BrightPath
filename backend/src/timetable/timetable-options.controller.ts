import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  AdmitsSchoolGrant,
  isAdmittedBySchoolGrant,
} from '../auth/role-grants/school-grant-door.helper';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { TimetableTeacherOptionsQueryDto } from './dto/timetable-options-query.dto';
import { TIMETABLE_CAPABILITY } from '../common/capabilities/timetable.capabilities';
import { TIMETABLE_WRITE_ROLES } from './timetable-policy.roles';
import { TimetableOptionsService } from './timetable-options.service';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/** The school of a drafter's stored grant; role-admitted callers keep their own scope. */
const grantScope = (req: RoleScopedRequest) =>
  isAdmittedBySchoolGrant(req) && req.organizationScope
    ? ([req.organizationScope] as const)
    : [];

@ApiTags('Timetables')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('timetables/options')
@UseGuards(SupabaseGuard, RolesGuard)
export class TimetableOptionsController {
  constructor(private readonly options: TimetableOptionsService) {}

  @Get('classes')
  @Roles(...TIMETABLE_WRITE_ROLES)
  @AdmitsSchoolGrant(TIMETABLE_CAPABILITY.DRAFT)
  @ApiOperation({ summary: 'Paginated class options for timetable editing' })
  classes(@Req() req: RoleScopedRequest, @Query() query: PaginationQueryDto) {
    return this.options.classes(
      requireTenantId(req.user?.tenant_id),
      query,
      requireActorId(req.user?.sub),
      ...grantScope(req),
    );
  }

  @Get('subjects')
  @Roles(...TIMETABLE_WRITE_ROLES)
  @AdmitsSchoolGrant(TIMETABLE_CAPABILITY.DRAFT)
  @ApiOperation({ summary: 'Paginated subject options for timetable editing' })
  subjects(@Req() req: RoleScopedRequest, @Query() query: PaginationQueryDto) {
    return this.options.subjects(
      requireTenantId(req.user?.tenant_id),
      query,
      requireActorId(req.user?.sub),
      ...grantScope(req),
    );
  }

  @Get('teachers')
  @Roles(...TIMETABLE_WRITE_ROLES)
  @AdmitsSchoolGrant(TIMETABLE_CAPABILITY.DRAFT)
  @ApiOperation({ summary: 'Paginated teacher options for timetable editing' })
  teachers(
    @Req() req: RoleScopedRequest,
    @Query() query: TimetableTeacherOptionsQueryDto,
  ) {
    return this.options.teachers(
      requireTenantId(req.user?.tenant_id),
      query,
      requireActorId(req.user?.sub),
      ...grantScope(req),
    );
  }
}
