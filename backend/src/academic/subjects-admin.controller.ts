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
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSubjectDto, UpdateSubjectDto } from './dto/subject.dto';
import {
  subjectCreateData,
  subjectUpdateData,
} from './subject-department-write.helper';
import { deleteSubjectSafely } from './subject-delete-guard.helper';
import { refuseDerivedSubject } from '../common/academic-derived-row.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { SUBJECTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * Subjects Admin Controller
 * Handles the admin write surface (create/update/delete) for subjects
 */
@ApiTags('Subjects')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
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
    @Request() req: RoleScopedRequest,
    @Body() data: CreateSubjectDto,
  ) {
    assertTenantWideOrganizationScope(req.organizationScope);
    // Explicit allowlist (no `{ ...dto } as unknown as Prisma` spread) so a DTO
    // field that drifts from a real subjects column fails tsc instead of being
    // silently spread into the create.
    const create = await subjectCreateData(
      this.prisma,
      requireTenantId(req.user.tenant_id),
      data,
    );
    return this.prisma.subjects.create({
      data: create,
      omit: SUBJECTS_UNAPPLIED_OMIT,
    });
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
    @Request() req: RoleScopedRequest,
    @Body() data: UpdateSubjectDto,
  ) {
    assertTenantWideOrganizationScope(req.organizationScope);
    const tenantId = req.user.tenant_id;
    // R65: fail CLOSED on a missing tenant. A null-tenant admin would otherwise
    // collapse the WHERE to { id } only and overwrite ANY tenant's subject.
    if (!tenantId)
      throw new ForbiddenException('User is not associated with a tenant');
    await refuseDerivedSubject(this.prisma, id, tenantId);
    // Explicit allowlist mirrors the create path — keeps the write honest if the
    // UpdateSubjectDto and the subjects columns ever drift apart.
    const update = await subjectUpdateData(this.prisma, tenantId, data);
    // A missing or other-tenant id matches no row. INV-TENANCY-013: that must
    // be indistinguishable from "not found" — 404, never 200 {count:0}.
    const result = await this.prisma.subjects.updateMany({
      where: { id, tenant_id: tenantId },
      data: update,
    });
    if (result.count === 0) throw new NotFoundException('Subject not found');
    return result;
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
    @Request() req: RoleScopedRequest,
  ) {
    assertTenantWideOrganizationScope(req.organizationScope);
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new ForbiddenException('No tenant'); // R65: fail closed vs cross-tenant delete // prettier-ignore
    // F0530: `subjects` has no deleted_at, and the LIVE baseline DDL declares
    // 14 of its 21 child FKs ON DELETE CASCADE — a bare deleteMany silently
    // erases grades, course materials, timetable + exam-timetable entries,
    // staff/class assignments, term grade summaries, discussion forums, online
    // quizzes and LMS assignments, three of which cascade a second level into
    // student submissions, quiz attempts and practical scores. The guard counts
    // every cascade child from the live DDL (six have no Prisma model, so the
    // counts are raw SQL), and runs inside one transaction holding the subject
    // row locked, so a child committed mid-flight cannot slip past the count
    // and be cascade-erased. See subject-delete-guard.helper.ts.
    return deleteSubjectSafely(this.prisma, id, tenantId);
  }
}
