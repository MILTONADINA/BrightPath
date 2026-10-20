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
} from '@nestjs/swagger';
import { Request } from 'express';
import { EnrollmentsService } from './enrollments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  ClassSectionSchoolScopeGuard,
  EnrollmentSchoolScopeGuard,
} from '../common/guards/school-scoped-resource.guards';
import { ClassRosterQueryDto } from './dto/enrollment-read-queries.dto';
import { ApiSchoolScopeResponses } from '../common/decorators/api-student-scope-responses.decorator';

@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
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
  @ApiResponse({
    status: 200,
    description: 'Class enrollments returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiSchoolScopeResponses('Class section')
  async findByClass(
    @Req() req: Request,
    @Param('classSectionId', ParseUUIDPipe) classSectionId: string,
    @Query() query: ClassRosterQueryDto,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.findByClass(
      tenantId,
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
    description: 'Detailed class enrollments returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiSchoolScopeResponses('Class section')
  async findByClassDetailed(
    @Req() req: Request,
    @Param('classSectionId', ParseUUIDPipe) classSectionId: string,
    @Query() query: ClassRosterQueryDto,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.findByClassDetailed(
      tenantId,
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
    @Req() req: Request,
    @Param('classSectionId', ParseUUIDPipe) classSectionId: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.getClassStats(tenantId, classSectionId);
  }

  @Get('class/:classSectionId/count')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get active enrollment count for a class section' })
  @ApiResponse({ status: 200, description: 'Active enrollment count returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiSchoolScopeResponses('Class section')
  async getActiveCount(
    @Req() req: Request,
    @Param('classSectionId', ParseUUIDPipe) classSectionId: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const count = await this.enrollmentsService.getActiveCount(
      tenantId,
      classSectionId,
    );
    return { count };
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get a single enrollment by ID' })
  @ApiResponse({ status: 200, description: 'Enrollment returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  async findOne(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.findOne(tenantId, id);
  }
}
