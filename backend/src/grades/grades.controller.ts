import {
  Controller,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Get,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiQuery,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { GradesService } from './grades.service';
import { GradesOwnershipService } from './grades-ownership.service';
import { CreateGradeDto, BulkGradesArrayPipe } from './dto/create-grade.dto';
import { UpdateGradeDto } from './dto/update-grade.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { GRADE_UPSERT_ROLES, GRADE_WRITE_ROLES } from './grades-access';
import { ApiBulkGradesBody } from './grades-bulk-api.decorator';
import { getDetailedStudentGrades } from './grades-detailed-query.helper';
import { requireTenantId } from '../common/require-tenant-id';
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesController {
  constructor(
    private readonly gradesService: GradesService,
    private readonly ownership: GradesOwnershipService,
  ) {}
  @Get('student/:studentId/detailed')
  @Roles(...GRADE_WRITE_ROLES)
  @ApiOperation({ summary: 'Get detailed grades for a student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiQuery({ name: 'termId', required: false, format: 'uuid' })
  @ApiQuery({ name: 'learnerOnly', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false, maximum: 100 })
  getStudentDetailed(
    @Param('studentId') studentId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return getDetailedStudentGrades(this.gradesService, studentId, req);
  }
  // ============ GRADE CRUD ============
  @Post()
  @Roles(...GRADE_WRITE_ROLES)
  @ApiOperation({ summary: 'Create a single grade entry' })
  @ApiResponse({ status: 201, description: 'Grade created' })
  create(@Body() createDto: CreateGradeDto, @Req() req: RoleScopedRequest) {
    return this.gradesService.create(
      createDto,
      req.user.sub,
      req.authorizedRoles ?? req.userRoles,
    );
  }
  @Post('bulk')
  @Roles(...GRADE_WRITE_ROLES)
  @ApiOperation({ summary: 'Create multiple grade entries at once' })
  @ApiBulkGradesBody()
  @ApiResponse({ status: 201, description: 'Grades created' })
  createBulk(
    @Body(BulkGradesArrayPipe) createDtos: CreateGradeDto[],
    @Req() req: RoleScopedRequest,
  ) {
    return this.gradesService.createBulk(
      createDtos,
      req.user.sub,
      req.authorizedRoles ?? req.userRoles,
    );
  }
  @Post('upsert')
  @Roles(...GRADE_UPSERT_ROLES)
  @ApiOperation({ summary: 'Create or update a grade entry (upsert)' })
  @ApiResponse({ status: 201, description: 'Grade created or updated' })
  upsert(@Body() createDto: CreateGradeDto, @Req() req: RoleScopedRequest) {
    return this.gradesService.upsert(
      createDto,
      req.user.sub,
      req.authorizedRoles ?? req.userRoles,
    );
  }

  @Post('bulk-upsert')
  @Roles(...GRADE_UPSERT_ROLES)
  @ApiOperation({ summary: 'Bulk create or update grade entries' })
  @ApiBulkGradesBody()
  @ApiResponse({ status: 201, description: 'Grades created/updated' })
  bulkUpsert(
    @Body(BulkGradesArrayPipe) createDtos: CreateGradeDto[],
    @Req() req: RoleScopedRequest,
  ) {
    return this.gradesService.bulkUpsert(
      createDtos,
      req.user.sub,
      req.authorizedRoles ?? req.userRoles,
    );
  }

  @Patch(':id')
  @Roles(...GRADE_WRITE_ROLES)
  @ApiOperation({ summary: 'Update a grade entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateGradeDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    await this.ownership.assertCanMutate(
      id,
      tenantId,
      req.user.sub,
      req.authorizedRoles ?? req.userRoles,
    );
    return this.gradesService.update(id, tenantId, updateDto, req.user.sub);
  }

  @Delete(':id')
  @Roles(...GRADE_WRITE_ROLES)
  @ApiOperation({ summary: 'Delete a grade entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    await this.ownership.assertCanMutate(
      id,
      tenantId,
      req.user.sub,
      req.authorizedRoles ?? req.userRoles,
    );
    return this.gradesService.remove(id, tenantId, req.user.sub);
  }
}
