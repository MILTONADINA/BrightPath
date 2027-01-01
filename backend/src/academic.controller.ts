import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
  Query,
  ParseUUIDPipe,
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
import { AcademicYearsService } from './academic/academic-years.service';
import { AcademicListPageQueryDto } from './academic/dto/academic-list-page.dto';
import { requireActorId } from './common/require-actor-id';
import { requireTenantId } from './common/require-tenant-id';
import { SupabaseGuard } from './auth/supabase.guard';
import { AdmitsSchoolGrant } from './auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from './auth/roles.guard';
import { Roles, UserRole } from './auth/roles.decorator';
import {
  CreateAcademicYearDto,
  UpdateAcademicYearDto,
} from './academic/dto/academic.dto';
import { AdmitsLevelHolder } from './common/school-holder-list-door';
import { assertTenantWideOrganizationScope } from './common/organization-scope.helper';

@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicController {
  constructor(private readonly yearsService: AcademicYearsService) {}

  // Academic Years
  @Post('years')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new academic year' })
  @ApiResponse({ status: 201, description: 'Academic year created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createYear(
    @Body() data: CreateAcademicYearDto,
    @Request() req: RoleScopedRequest,
  ) {
    assertTenantWideOrganizationScope(req.organizationScope);
    // tenant_id is the caller's JWT tenant — never a body-supplied value.
    return this.yearsService.create({
      tenant_id: requireTenantId(req.user?.tenant_id),
      name: data.name,
      start_date: data.start_date,
      end_date: data.end_date,
      is_current: data.is_current,
      status: data.status,
    });
  }

  @Get('years')
  @AdmitsSchoolGrant('tertiary.academic_period.draft')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @AdmitsLevelHolder()
  @ApiOperation({ summary: 'List all academic years for the current tenant' })
  @ApiResponse({
    status: 200,
    description: 'Page: { data, meta: { total, limit, hasMore, nextCursor } }',
  })
  findAllYears(
    @Request() req: Express.Request,
    @Query() query: AcademicListPageQueryDto,
  ) {
    return this.yearsService.findAll(requireActorId(req.user?.sub), query);
  }

  @Get('years/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Get a single academic year by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Academic year details' })
  @ApiResponse({ status: 404, description: 'Academic year not found' })
  findOneYear(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: Express.Request,
  ) {
    return this.yearsService.findOne(id, requireTenantId(req.user?.tenant_id));
  }

  @Patch('years/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update an academic year' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Academic year updated' })
  @ApiResponse({ status: 404, description: 'Academic year not found' })
  updateYear(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateAcademicYearDto,
    @Request() req: RoleScopedRequest,
  ) {
    assertTenantWideOrganizationScope(req.organizationScope);
    return this.yearsService.update(
      id,
      requireTenantId(req.user?.tenant_id),
      data,
    );
  }

  @Delete('years/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an academic year' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Academic year deleted' })
  removeYear(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: RoleScopedRequest,
  ) {
    assertTenantWideOrganizationScope(req.organizationScope);
    return this.yearsService.remove(id, requireTenantId(req.user?.tenant_id));
  }
}
