import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { GradesService } from './grades.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { CreateGradeDto } from './dto/create-grade.dto';
import { UpdateGradeDto } from './dto/update-grade.dto';
import { GradesQueryDto } from './dto/grades-query.dto';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesController {
  constructor(private readonly gradesService: GradesService) {}

  // ============ GRADE CRUD ============

  @Post()
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Create a single grade entry' })
  @ApiResponse({ status: 201, description: 'Grade created' })
  create(@Body() createDto: CreateGradeDto, @Req() req: AuthenticatedRequest) {
    return this.gradesService.create(createDto, req.user.sub);
  }

  @Post('bulk')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Create multiple grade entries at once' })
  @ApiResponse({ status: 201, description: 'Grades created' })
  createBulk(
    @Body() createDtos: CreateGradeDto[],
    @Req() req: AuthenticatedRequest,
  ) {
    return this.gradesService.createBulk(createDtos, req.user.sub);
  }

  @Post('upsert')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Create or update a grade entry (upsert)' })
  @ApiResponse({ status: 201, description: 'Grade created or updated' })
  upsert(@Body() createDto: CreateGradeDto, @Req() req: AuthenticatedRequest) {
    return this.gradesService.upsert(createDto, req.user.sub);
  }

  @Post('bulk-upsert')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Bulk create or update grade entries' })
  @ApiResponse({ status: 201, description: 'Grades created/updated' })
  bulkUpsert(
    @Body() createDtos: CreateGradeDto[],
    @Req() req: AuthenticatedRequest,
  ) {
    return this.gradesService.bulkUpsert(createDtos, req.user.sub);
  }

  @Get()
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
  )
  @ApiOperation({ summary: 'List grades with optional filters' })
  @ApiResponse({ status: 200, description: 'Filtered grade list' })
  findAll(
    @Query() query: GradesQueryDto,
    @Query() pagination: PaginationQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.findAll(tenantId, {
      studentId: query.studentId,
      subjectId: query.subjectId,
      classId: query.classId,
      termId: query.termId,
      assessmentId: query.assessmentId,
      page: pagination.page ?? 1,
      limit: pagination.limit ?? 25,
    });
  }

  @Get('student/:studentId')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
  )
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get all grades for a specific student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  findByStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query('termId') termId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.findByStudent(studentId, tenantId, termId);
  }

  @Get('average/:studentId/:subjectId/:termId')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
  )
  @UseGuards(ParentChildGuard)
  @ApiOperation({
    summary: 'Calculate weighted average for a student in a subject for a term',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiParam({ name: 'subjectId', format: 'uuid' })
  @ApiParam({ name: 'termId', format: 'uuid' })
  calculateAverage(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Param('subjectId', ParseUUIDPipe) subjectId: string,
    @Param('termId', ParseUUIDPipe) termId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.calculateStudentAverage(
      studentId,
      subjectId,
      termId,
      tenantId,
    );
  }

  @Patch(':id')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Update a grade entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateGradeDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.update(id, tenantId, updateDto);
  }

  @Delete(':id')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Delete a grade entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.remove(id, tenantId);
  }
}
