import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
  Request,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SubjectOptionGroupRowDto } from './dto/academic-page-rows.dto';
import { ApiIdKeysetPage } from '../common/dto/id-keyset-page-response.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { SubjectOptionGroupsService } from './subject-option-groups.service';
import { CreateOptionGroupDto } from './dto/subject-option-group.dto';
import { IdKeysetQueryDto } from '../common/dto/id-keyset-query.dto';
import { SUBJECTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { ListSubjectsQueryDto } from './dto/list-subjects-query.dto';
import { listSubjectsPage } from './subjects-read.helper';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Subjects Controller
 * Handles subject CRUD operations for backend-first architecture
 */
@ApiTags('Subjects')
@ApiBearerAuth('supabase-jwt')
@Controller('academic/subjects')
@UseGuards(SupabaseGuard, RolesGuard)
export class SubjectsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly optionGroups: SubjectOptionGroupsService,
  ) {}

  /**
   * Get all subjects
   */
  @Get()
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.STUDENT,
    UserRole.PARENT,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'List all subjects' })
  @ApiResponse({ status: 200, description: 'List of subjects' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findAll(
    @Request() req: AuthenticatedRequest,
    @Query() query: ListSubjectsQueryDto = {},
  ) {
    return listSubjectsPage(this.prisma, req.user.tenant_id, query);
  }

  /**
   * Subject option-groups — MUST be declared before @Get(':id') so the static
   * `option-groups` path is registered first and is not swallowed by the
   * :id ParseUUIDPipe route (which would 400 on "option-groups").
   */
  @Get('option-groups')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'List subject option-groups' })
  @ApiIdKeysetPage(
    'Keyset page `{ data, meta }` of option groups',
    SubjectOptionGroupRowDto,
  )
  listOptionGroups(
    @Request() req: AuthenticatedRequest,
    @Query() query: IdKeysetQueryDto,
  ) {
    return this.optionGroups.list(req.user.sub, query);
  }

  @Post('option-groups')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Create a subject option-group' })
  @ApiResponse({ status: 201, description: 'Option group created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Tenant-wide authority is required',
  })
  createOptionGroup(
    @Body() dto: CreateOptionGroupDto,
    @Request() req: RoleScopedRequest,
  ) {
    assertTenantWideOrganizationScope(req.organizationScope);
    return this.optionGroups.create(req.user.sub, dto);
  }

  /**
   * Get a single subject — scoped to the caller's tenant
   */
  @Get(':id')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.STUDENT,
    UserRole.PARENT,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Get a single subject by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Subject details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Subject not found' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id;
    // Fail closed: a tenant-less caller must not fetch any subject row by id
    // cross-tenant. Always require a concrete tenant_id in the where clause.
    if (!tenantId) return null;
    return this.prisma.subjects.findFirst({
      where: { id, tenant_id: tenantId },
      omit: SUBJECTS_UNAPPLIED_OMIT,
    });
  }
}
