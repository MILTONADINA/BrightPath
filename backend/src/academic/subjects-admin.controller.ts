import {
  Controller,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
  ParseUUIDPipe,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { CreateSubjectDto, UpdateSubjectDto } from './dto/subject.dto';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Subjects Admin Controller
 * Handles the admin write surface (create/update/delete) for subjects
 */
@ApiTags('Subjects')
@ApiBearerAuth('supabase-jwt')
@Controller('academic/subjects')
@UseGuards(SupabaseGuard, RolesGuard)
export class SubjectsAdminController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a subject
   */
  @Post()
  @ApiOperation({ summary: 'Create a subject' })
  @ApiResponse({ status: 201, description: 'Subject created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin only' })
  @Roles(UserRole.ADMIN)
  async create(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateSubjectDto,
  ) {
    // Explicit allowlist (no `{ ...dto } as unknown as Prisma` spread) so a DTO
    // field that drifts from a real subjects column fails tsc instead of being
    // silently spread into the create.
    const create: Prisma.subjectsUncheckedCreateInput = {
      tenant_id: req.user.tenant_id ?? '',
      name: data.name,
      code: data.code,
      description: data.description,
      category: data.category,
      is_active: data.is_active,
    };
    return this.prisma.subjects.create({ data: create });
  }

  /**
   * Update a subject — scoped to the caller's tenant
   */
  @Patch(':id')
  @ApiOperation({ summary: 'Update a subject' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Subject updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin only' })
  @ApiResponse({ status: 404, description: 'Subject not found' })
  @Roles(UserRole.ADMIN)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
    @Body() data: UpdateSubjectDto,
  ) {
    const tenantId = req.user.tenant_id;
    // R65: fail CLOSED on a missing tenant. A null-tenant admin would otherwise
    // collapse the WHERE to { id } only and overwrite ANY tenant's subject.
    if (!tenantId)
      throw new ForbiddenException('User is not associated with a tenant');
    // Explicit allowlist mirrors the create path — keeps the write honest if the
    // UpdateSubjectDto and the subjects columns ever drift apart.
    const update: Prisma.subjectsUncheckedUpdateInput = {
      name: data.name,
      code: data.code,
      description: data.description,
      category: data.category,
      is_active: data.is_active,
    };
    return this.prisma.subjects.updateMany({
      where: { id, tenant_id: tenantId },
      data: update,
    });
  }

  /**
   * Delete a subject — scoped to the caller's tenant
   */
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a subject' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Subject deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin only' })
  @ApiResponse({ status: 404, description: 'Subject not found' })
  @Roles(UserRole.ADMIN)
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new ForbiddenException('No tenant'); // R65: fail closed vs cross-tenant delete // prettier-ignore
    const tenantScope = { tenant_id: tenantId };
    // R9-10 sibling: subjects has no deleted_at (hard-delete only) and several
    // child FKs (grades.subject_id, class_subjects.subject_id,
    // subject_assignments.subject_id, timetable_entries, ...) are onDelete:
    // Cascade. A bare deleteMany silently cascade-wipes every grade for the
    // subject — defeating the grades soft-delete invariant — plus its class
    // links and assignments. Block the delete when dependent records exist.
    const dependentScope = { subject_id: id, ...tenantScope };
    const [grades, classSubjects, subjectAssignments] = await Promise.all([
      this.prisma.grades.count({ where: dependentScope }),
      this.prisma.class_subjects.count({ where: dependentScope }),
      this.prisma.subject_assignments.count({ where: dependentScope }),
    ]);
    const dependents = grades + classSubjects + subjectAssignments;
    if (dependents > 0) {
      throw new ConflictException(
        `Cannot delete subject: ${dependents} dependent record(s) (grades, class assignments or subject assignments) reference it. Remove or reassign them first.`,
      );
    }
    return this.prisma.subjects.deleteMany({
      where: { id, ...tenantScope },
    });
  }
}
