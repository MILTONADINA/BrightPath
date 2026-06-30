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
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { LmsMaterialsQueryService } from '../lms/lms-materials-query.service';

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
@Controller('academic/materials')
@UseGuards(SupabaseGuard, RolesGuard)
export class CourseMaterialsController {
  constructor(private readonly materialsQuery: LmsMaterialsQueryService) {}

  @Get()
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.STUDENT,
  )
  @ApiOperation({ summary: 'List course materials for a class section' })
  @ApiQuery({ name: 'classId', description: 'Class section UUID' })
  @ApiResponse({ status: 200, description: 'List of course materials' })
  @ApiResponse({ status: 400, description: 'Invalid class id' })
  async byClass(
    @Request() req: AuthenticatedRequest,
    @Query('classId') classId?: string,
  ) {
    const id = (classId ?? '').trim();
    if (id.length === 0) return [];
    if (!UUID_RE.test(id)) {
      throw new BadRequestException('classId must be a valid UUID');
    }

    // The query service applies the enrollment + visibility gate: staff see
    // every row, a student only gets published material for a class they are
    // enrolled in (never private drafts / non-enrolled classes).
    return this.materialsQuery.listRawForClass({
      tenantId: req.user?.tenant_id ?? '',
      userId: req.user?.sub,
      userRoles: req.userRoles ?? [],
      classId: id,
    });
  }

  @Get('by-courses')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.STUDENT,
  )
  @ApiOperation({ summary: 'List course materials for a set of courses' })
  @ApiQuery({
    name: 'courseIds',
    description: 'Comma-separated list of course UUIDs',
  })
  @ApiResponse({ status: 200, description: 'List of course materials' })
  @ApiResponse({ status: 400, description: 'Invalid course ids' })
  async byCourses(
    @Request() req: AuthenticatedRequest,
    @Query('courseIds') courseIds?: string,
  ) {
    const ids = (courseIds ?? '')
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
      tenantId: req.user?.tenant_id ?? '',
      userId: req.user?.sub,
      userRoles: req.userRoles ?? [],
      courseIds: ids,
    });
  }
}
