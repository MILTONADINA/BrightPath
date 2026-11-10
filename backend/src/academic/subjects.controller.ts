import {
  Body,
  Controller,
  Get,
  NotFoundException,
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
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { SubjectOptionGroupsService } from './subject-option-groups.service';
import { CreateOptionGroupDto } from './dto/subject-option-group.dto';
import { SUBJECTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { ListSubjectsQueryDto } from './dto/list-subjects-query.dto';
import {
  listSubjectsPage,
  subjectSchoolScopeWhere,
} from './subjects-read.helper';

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
    @Request() req: RoleScopedRequest,
    @Query() query: ListSubjectsQueryDto = {},
  ) {
    return listSubjectsPage(
      this.prisma,
      req.user.tenant_id,
      query,
      req.organizationScope ?? { tenantWide: false, organizationIds: [] },
    );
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
  @ApiResponse({ status: 200, description: 'Option groups' })
  listOptionGroups(@Request() req: AuthenticatedRequest) {
    return this.optionGroups.list(req.user.sub);
  }

  @Post('option-groups')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Create a subject option-group' })
  @ApiResponse({ status: 201, description: 'Option group created' })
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
    @Request() req: RoleScopedRequest,
  ) {
    const tenantId = req.user.tenant_id;
    // Fail closed: a tenant-less caller matches nothing (INV-TENANCY-013), and
    // a subject outside the caller's tenant or school scope is indistinguishable
    // from a missing one: 404, never 200 with a null body (FR-001).
    if (!tenantId) throw new NotFoundException('Subject not found');
    const subject = await this.prisma.subjects.findFirst({
      // FR-013: a quarantined subject (no school) is not a school read.
      where: {
        id,
        tenant_id: tenantId,
        needs_school_assignment: false,
        ...subjectSchoolScopeWhere(
          req.organizationScope ?? { tenantWide: false, organizationIds: [] },
        ),
      },
      omit: SUBJECTS_UNAPPLIED_OMIT,
    });
    if (!subject) throw new NotFoundException('Subject not found');
    return subject;
  }
}
