import { requireTenantId } from '../common/require-tenant-id';
import {
  Controller,
  Get,
  UseGuards,
  Param,
  Query,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { EnrollmentsService } from './enrollments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  ClassSectionSchoolScopeGuard,
  EnrollmentSchoolScopeGuard,
  studentReadScopeWhere,
} from '../common/guards/school-scoped-resource.guards';
import { ClassRosterQueryDto } from './dto/enrollment-read-queries.dto';
import {
  ApiBadRequestUnauthorized,
  ApiSchoolScopeResponses,
} from '../common/decorators/api-student-scope-responses.decorator';
@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrollments')
@UseGuards(
  SupabaseGuard,
  RolesGuard,
  ClassSectionSchoolScopeGuard,
  EnrollmentSchoolScopeGuard,
)
export class EnrollmentsClassQueriesController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Get('class/:classSectionId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get enrollments for a class section' })
  @ApiResponse({ status: 200, description: 'Class enrollments returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiSchoolScopeResponses('Class section')
  async findByClass(
    @Req() req: RoleScopedRequest,
    @Param('classSectionId', ParseUUIDPipe) classSectionId: string,
    @Query() query: ClassRosterQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.findByClass(
      tenantId,
      studentReadScopeWhere(req),
      classSectionId,
      query.status || 'enrolled',
      query,
    );
  }

  @Get('class/:classSectionId/detailed')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get detailed enrollments for a class section' })
  @ApiResponse({
    status: 200,
    description: 'Detailed class enrollments returned',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiSchoolScopeResponses('Class section')
  async findByClassDetailed(
    @Req() req: RoleScopedRequest,
    @Param('classSectionId', ParseUUIDPipe) classSectionId: string,
    @Query() query: ClassRosterQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.findByClassDetailed(
      tenantId,
      studentReadScopeWhere(req),
      classSectionId,
      query.status || 'enrolled',
      query,
    );
  }

  @Get('class/:classSectionId/stats')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get enrollment statistics for a class section' })
  @ApiResponse({
    status: 200,
    description: 'Class enrollment statistics returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiSchoolScopeResponses('Class section')
  async getClassStats(
    @Req() req: RoleScopedRequest,
    @Param('classSectionId', ParseUUIDPipe) classSectionId: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.getClassStats(
      tenantId,
      studentReadScopeWhere(req),
      classSectionId,
    );
  }

  @Get('class/:classSectionId/count')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get active enrollment count for a class section' })
  @ApiResponse({ status: 200, description: 'Active enrollment count returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiSchoolScopeResponses('Class section')
  async getActiveCount(
    @Req() req: RoleScopedRequest,
    @Param('classSectionId', ParseUUIDPipe) classSectionId: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const count = await this.enrollmentsService.getActiveCount(
      tenantId,
      studentReadScopeWhere(req),
      classSectionId,
    );
    return { count };
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get a single enrollment by ID' })
  @ApiResponse({ status: 200, description: 'Enrollment returned successfully' })
  @ApiBadRequestUnauthorized()
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  async findOne(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.findOne(
      tenantId,
      studentReadScopeWhere(req),
      id,
    );
  }
}
