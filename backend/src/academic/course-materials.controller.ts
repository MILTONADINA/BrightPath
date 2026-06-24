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
import { PrismaService } from '../prisma/prisma.service';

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
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  @ApiOperation({ summary: 'List course materials for a class section' })
  @ApiQuery({ name: 'classId', description: 'Class section UUID' })
  @ApiResponse({ status: 200, description: 'List of course materials' })
  @ApiResponse({ status: 400, description: 'Invalid class id' })
  async byClass(
    @Request() req: AuthenticatedRequest,
    @Query('classId') classId?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const id = (classId ?? '').trim();
    if (id.length === 0) return [];
    if (!UUID_RE.test(id)) {
      throw new BadRequestException('classId must be a valid UUID');
    }

    // tenant_id from JWT scopes the query so a caller can only read materials
    // belonging to their own tenant, even if a foreign class id is passed.
    return this.prisma.course_materials.findMany({
      where: { tenant_id: tenantId, class_id: id },
      orderBy: [{ display_order: 'asc' }, { created_at: 'desc' }],
      take: 500,
    });
  }

  @Get('by-courses')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.STUDENT,
    UserRole.PARENT,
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
    const tenantId = req.user?.tenant_id ?? '';
    const ids = (courseIds ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter((id) => id.length > 0);

    if (ids.length === 0) return [];
    if (ids.some((id) => !UUID_RE.test(id))) {
      throw new BadRequestException('courseIds must be valid UUIDs');
    }

    // tenant_id from JWT scopes the query so a caller can only read materials
    // belonging to their own tenant, even if foreign course ids are passed.
    return this.prisma.course_materials.findMany({
      where: { tenant_id: tenantId, course_id: { in: ids } },
      orderBy: [{ course_id: 'asc' }, { display_order: 'asc' }],
      take: 500,
    });
  }
}
