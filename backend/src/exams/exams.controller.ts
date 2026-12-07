import {
  Controller,
  Get,
  Post,
  Body,
  Param,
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
  ApiBearerAuth,
  ApiQuery,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { ExamsService } from './exams.service';
import { ExamsSeatingService } from './exams-seating.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  RolesGuard,
  type RoleScopedRequest as ScopedReq,
} from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import {
  CreateExamTimetableEntryDto,
  GenerateSeatingDto,
} from './dto/exams.dto';
import { learnerOnlyRequest } from './exams-learner-visibility.helper';
import { StudentSchoolScopeGuard } from '../common/guards/school-scoped-resource.guards';
import { requestRoleScope } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Exams')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('exams')
@UseGuards(SupabaseGuard, RolesGuard)
export class ExamsController {
  constructor(
    private readonly examsService: ExamsService,
    private readonly seatingService: ExamsSeatingService,
  ) {}

  // ============ TIMETABLE ============
  @Post('timetable')
  @Roles(UserRole.ADMIN, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Create an exam timetable entry' })
  @ApiResponse({ status: 201, description: 'Timetable entry created' })
  createTimetableEntry(
    @Body() dto: CreateExamTimetableEntryDto,
    @Req() req: ScopedReq,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.examsService.createTimetableEntry(
      dto,
      tenantId,
      requestRoleScope(req),
    );
  }

  @Get('sessions/:id/timetable')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  @ApiOperation({ summary: 'Get exam timetable for a session' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getTimetable(@Param('id', ParseUUIDPipe) id: string, @Req() req: ScopedReq) {
    return this.examsService.getTimetable(
      id,
      requireTenantId(req.user?.tenant_id),
      requestRoleScope(req),
      learnerOnlyRequest(req),
    );
  }

  // ============ SEATING ============

  @Post('seating/generate')
  @Roles(UserRole.ADMIN, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Auto-generate seating arrangement for an exam' })
  @ApiResponse({ status: 201, description: 'Seating plan generated' })
  generateSeating(@Body() dto: GenerateSeatingDto, @Req() req: ScopedReq) {
    return this.seatingService.generateSeating(
      dto,
      requireTenantId(req.user?.tenant_id),
      requestRoleScope(req),
    );
  }

  @Get('timetable/:id/seating')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
  )
  @ApiOperation({ summary: 'Get seating arrangement for a timetable entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getSeating(@Param('id', ParseUUIDPipe) id: string, @Req() req: ScopedReq) {
    return this.examsService.getSeating(
      id,
      requireTenantId(req.user?.tenant_id),
      requestRoleScope(req),
    );
  }

  @Get('student/:studentId/seating')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @UseGuards(StudentSchoolScopeGuard, ParentChildGuard)
  @ApiOperation({ summary: 'Get seating assignment for a specific student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiQuery({
    name: 'exam_session_id',
    required: false,
    type: String,
    format: 'uuid',
  })
  @ApiResponse({
    status: 403,
    description: 'Parent not linked to this student',
  })
  getStudentSeating(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query('exam_session_id', new ParseUUIDPipe({ optional: true }))
    examSessionId: string | undefined,
    @Req() req: ScopedReq,
  ) {
    return this.examsService.getStudentSeating(
      studentId,
      examSessionId,
      requireTenantId(req.user?.tenant_id),
      requestRoleScope(req),
      learnerOnlyRequest(req),
    );
  }
}
