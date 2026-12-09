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
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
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
import { ApiStudentGradesDetailed } from './grades-detailed-api.decorator';
import { getDetailedStudentGrades } from './grades-detailed-query.helper';
import { StudentGradesDetailedQueryDto } from './dto/student-grades-detailed-query.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { ApiGradeWriteResponse } from '../assessments/assessment-delete-responses.decorator';
import { gradeVerifierPrincipalId } from '../hod/hod-grade-verify-capability.helper';
import { refuseGradeDelete } from './grades-write-authority.helper';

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
  @ApiStudentGradesDetailed()
  getStudentDetailed(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: StudentGradesDetailedQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return getDetailedStudentGrades(this.gradesService, studentId, query, req);
  }
  // ============ GRADE CRUD ============
  @Post()
  @Roles(...GRADE_WRITE_ROLES)
  @ApiOperation({ summary: 'Create a single grade entry' })
  @ApiGradeWriteResponse(201, 'Grade created')
  async create(
    @Body() createDto: CreateGradeDto,
    @Req() req: RoleScopedRequest,
  ) {
    const [principal, roles] = await this.drafts(req, [createDto]);
    return this.gradesService.create(createDto, principal, roles);
  }
  @Post('bulk')
  @Roles(...GRADE_WRITE_ROLES)
  @ApiOperation({ summary: 'Create multiple grade entries at once' })
  @ApiBulkGradesBody()
  @ApiGradeWriteResponse(201, 'Grades created')
  async createBulk(
    @Body(BulkGradesArrayPipe) createDtos: CreateGradeDto[],
    @Req() req: RoleScopedRequest,
  ) {
    const [principal, roles] = await this.drafts(req, createDtos);
    return this.gradesService.createBulk(createDtos, principal, roles);
  }
  @Post('upsert')
  @Roles(...GRADE_UPSERT_ROLES)
  @ApiOperation({ summary: 'Create or update a grade entry (upsert)' })
  @ApiGradeWriteResponse(201, 'Grade created or updated')
  async upsert(
    @Body() createDto: CreateGradeDto,
    @Req() req: RoleScopedRequest,
  ) {
    const [principal, roles] = await this.drafts(req, [createDto]);
    return this.gradesService.upsert(createDto, principal, roles);
  }

  @Post('bulk-upsert')
  @Roles(...GRADE_UPSERT_ROLES)
  @ApiOperation({ summary: 'Bulk create or update grade entries' })
  @ApiBulkGradesBody()
  @ApiGradeWriteResponse(201, 'Grades created/updated')
  async bulkUpsert(
    @Body(BulkGradesArrayPipe) createDtos: CreateGradeDto[],
    @Req() req: RoleScopedRequest,
  ) {
    const [principal, roles] = await this.drafts(req, createDtos);
    return this.gradesService.bulkUpsert(createDtos, principal, roles);
  }

  @Patch(':id')
  @Roles(...GRADE_WRITE_ROLES)
  @ApiOperation({ summary: 'Update a grade entry' })
  @ApiGradeWriteResponse(200, 'Grade updated')
  @ApiParam({ name: 'id', format: 'uuid' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateGradeDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    const principal = gradeVerifierPrincipalId(req);
    await this.ownership.authorizeDraft({ gradeId: id }, tenantId, principal);
    const roles = req.authorizedRoles ?? req.userRoles;
    await this.ownership.assertCanMutate(id, tenantId, principal, roles);
    return this.gradesService.update(id, tenantId, updateDto, principal);
  }

  @Delete(':id')
  @Roles(...GRADE_WRITE_ROLES)
  @ApiOperation({ summary: 'Delete a grade entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  remove(
    @Param('id', ParseUUIDPipe) _id: string,
    @Req() req: RoleScopedRequest,
  ) {
    // Feature 01 names no capability for erasing a grade: deny by default.
    requireTenantId(req.user.tenant_id);
    return refuseGradeDelete();
  }

  /** The draft grant (grades-write-authority.helper) in every row's school. */
  private async drafts(req: RoleScopedRequest, rows: CreateGradeDto[]) {
    const tenantId = requireTenantId(req.user.tenant_id);
    const principal = gradeVerifierPrincipalId(req);
    const assessmentIds = rows.map((row) => row.assessment_id);
    await this.ownership.authorizeDraft({ assessmentIds }, tenantId, principal);
    return [principal, req.authorizedRoles ?? req.userRoles] as const;
  }
}
