import {
  Controller,
  Get,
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
import { RolesGuard, type RoleScopedRequest } from './auth/roles.guard';
import { Roles, UserRole } from './auth/roles.decorator';
import { UpdateAcademicYearDto } from './academic/dto/academic.dto';
import { assertTenantWideOrganizationScope } from './common/organization-scope.helper';

@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicController {
  constructor(private readonly yearsService: AcademicYearsService) {}

  // Academic Years. POST /academic/years lives in
  // academic/academic-year-create.controller.ts (capability-admitted).
  @Get('years')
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
