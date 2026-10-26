import {
  Controller,
  Get,
  Query,
  UseGuards,
  Request,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiOkResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { LmsMaterialsQueryService } from '../lms/lms-materials-query.service';
import {
  ACADEMIC_COURSE_MATERIAL_READ_ROLES,
  ACADEMIC_COURSE_MATERIAL_WRITE_ROLES,
} from './academic-course-material-policy.roles';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { toMaterialPage } from '../lms/material-page.helper';
import {
  MaterialByClassQueryDto,
  MaterialByCoursesQueryDto,
} from '../lms/dto/material-page-query.dto';
import { CourseMaterialResponseDto } from '../lms/dto/course-material-response.dto';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Course Materials Controller (academic module)
 * Read access to course materials, filtered by a set of course ids — used by
 * the student "my materials" view which fetches materials for all courses the
 * student is enrolled in.
 */
@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic/materials')
@UseGuards(SupabaseGuard, RolesGuard)
export class CourseMaterialsController {
  constructor(private readonly materialsQuery: LmsMaterialsQueryService) {}

  @Get()
  @Roles(...ACADEMIC_COURSE_MATERIAL_READ_ROLES)
  @ApiOperation({ summary: 'List course materials for a class section' })
  @ApiOkResponse({
    type: [CourseMaterialResponseDto],
    description: 'List of course materials',
  })
  @ApiResponse({ status: 400, description: 'Invalid class id' })
  async byClass(
    @Request() req: AuthenticatedRequest,
    @Query() query: MaterialByClassQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const paging = toMaterialPage(query);
    const id = (query.classId ?? '').trim();
    if (id.length === 0) return [];
    if (!UUID_RE.test(id)) {
      throw new BadRequestException('classId must be a valid UUID');
    }

    // The query service pairs staff authority with its role-row school. A
    // learner branch sees only published enrolled material, even when the same
    // caller is staff in another school.
    return this.materialsQuery.listRawForClass({
      tenantId,
      userId: requireActorId(req.user?.sub),
      userRoles: req.userRoles ?? [],
      classId: id,
      staffCapabilityRoles: ACADEMIC_COURSE_MATERIAL_WRITE_ROLES,
      paging,
    });
  }

  @Get('by-courses')
  @Roles(...ACADEMIC_COURSE_MATERIAL_READ_ROLES)
  @ApiOperation({ summary: 'List course materials for a set of courses' })
  @ApiOkResponse({
    type: [CourseMaterialResponseDto],
    description: 'List of course materials',
  })
  @ApiResponse({ status: 400, description: 'Invalid course ids' })
  async byCourses(
    @Request() req: AuthenticatedRequest,
    @Query() query: MaterialByCoursesQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const paging = toMaterialPage(query);
    const ids = (query.courseIds ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter((id) => id.length > 0);

    if (ids.length === 0) return [];
    if (ids.some((id) => !UUID_RE.test(id))) {
      throw new BadRequestException('courseIds must be valid UUIDs');
    }

    // Same enrollment + visibility gate as byClass, constrained to the
    // requested course ids; a non-enrolled student receives [].
    return this.materialsQuery.listRawForCourses({
      tenantId,
      userId: requireActorId(req.user?.sub),
      userRoles: req.userRoles ?? [],
      courseIds: ids,
      staffCapabilityRoles: ACADEMIC_COURSE_MATERIAL_WRITE_ROLES,
      paging,
    });
  }
}
