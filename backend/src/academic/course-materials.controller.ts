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
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from '../lms/lms-capability.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { LmsMaterialsQueryService } from '../lms/lms-materials-query.service';
import {
  ACADEMIC_COURSE_MATERIAL_READ_ROLES,
  ACADEMIC_COURSE_MATERIAL_WRITE_ROLES,
} from './academic-course-material-policy.roles';
import {
  CourseMaterialsByClassPageDto,
  CourseMaterialsByClassQueryDto,
  CourseMaterialsByCoursesPageDto,
  CourseMaterialsByCoursesQueryDto,
} from './dto/course-materials-by-courses.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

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
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@RequireLmsCapability('materials')
export class CourseMaterialsController {
  constructor(private readonly materialsQuery: LmsMaterialsQueryService) {}

  @Get()
  @Roles(...ACADEMIC_COURSE_MATERIAL_READ_ROLES)
  @ApiOperation({ summary: 'List course materials for a class section' })
  @ApiOkResponse({ type: CourseMaterialsByClassPageDto })
  @ApiResponse({ status: 400, description: 'Invalid class id or cursor' })
  async byClass(
    @Request() req: AuthenticatedRequest,
    @Query() query: CourseMaterialsByClassQueryDto = {},
  ): Promise<CourseMaterialsByClassPageDto> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const id = (query.classId ?? '').trim();
    if (id.length === 0) {
      const limit = query.limit ?? 100;
      return {
        data: [],
        meta: { total: 0, limit, hasMore: false, nextCursor: null },
      };
    }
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
      limit: query.limit ?? 100,
      after: query.after,
    });
  }

  @Get('by-courses')
  @Roles(...ACADEMIC_COURSE_MATERIAL_READ_ROLES)
  @ApiOperation({ summary: 'List course materials for a set of courses' })
  @ApiOkResponse({ type: CourseMaterialsByCoursesPageDto })
  @ApiResponse({ status: 400, description: 'Invalid course ids or cursor' })
  async byCourses(
    @Request() req: AuthenticatedRequest,
    @Query() query: CourseMaterialsByCoursesQueryDto = {},
  ): Promise<CourseMaterialsByCoursesPageDto> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const ids = (query.courseIds ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter((id) => id.length > 0);

    if (ids.length === 0) {
      const limit = query.limit ?? 100;
      return {
        data: [],
        meta: { total: 0, limit, hasMore: false, nextCursor: null },
      };
    }
    if (ids.some((id) => !UUID_RE.test(id))) {
      throw new BadRequestException('courseIds must be valid UUIDs');
    }

    // Same enrollment + visibility gate as byClass, constrained to the
    // requested course ids; a non-enrolled student receives an empty page.
    return this.materialsQuery.listRawForCourses({
      tenantId,
      userId: requireActorId(req.user?.sub),
      userRoles: req.userRoles ?? [],
      courseIds: ids,
      staffCapabilityRoles: ACADEMIC_COURSE_MATERIAL_WRITE_ROLES,
      limit: query.limit ?? 100,
      after: query.after,
    });
  }
}
