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
import { UpdateSubjectDto } from './dto/subject.dto';
import { CreateSubjectDefinitionDto } from './dto/subject-definition.dto';
import { SubjectDefinitionsService } from './subject-definitions.service';
import {
  removeSchoolAssignedSubject,
  updateSchoolAssignedSubject,
} from './subject-legacy-write.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { requireActorId } from '../common/require-actor-id';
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
  constructor(
    private readonly prisma: PrismaService,
    private readonly definitions: SubjectDefinitionsService,
  ) {}

  /**
   * Create a subject in one school (BP-ACADEMIC-SUBJECT-001, FR-013). The school
   * and intent come from the body; the actor's scope must cover the school.
   */
  @Post()
  @ApiOperation({
    summary: 'Create a subject in one school (ZERO_OR_ONE by intent_id)',
  })
  @ApiResponse({ status: 201, description: 'Subject created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin only' })
  @ApiResponse({ status: 404, description: 'School not found' })
  @ApiResponse({
    status: 409,
    description: 'Code already in use in the school',
  })
  @Roles(UserRole.ADMIN)
  async create(
    @Request() req: RoleScopedRequest,
    @Body() data: CreateSubjectDefinitionDto,
  ) {
    return this.definitions.create(
      {
        tenantId: requireTenantId(req.user.tenant_id),
        actorUserId: requireActorId(req.user.sub),
        scope: req.organizationScope ?? {
          tenantWide: false,
          organizationIds: [],
        },
      },
      data,
    );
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
    // R65: fail CLOSED on a missing tenant (see subject-legacy-write.helper.ts).
    if (!tenantId)
      throw new ForbiddenException('User is not associated with a tenant');
    return updateSchoolAssignedSubject(this.prisma, tenantId, id, data);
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
    // F0530: hard delete guarded by the locked dependent count (see
    // subject-delete-guard.helper.ts). FR-001: quarantined subjects 404 first.
    return removeSchoolAssignedSubject(this.prisma, tenantId, id);
  }
}
