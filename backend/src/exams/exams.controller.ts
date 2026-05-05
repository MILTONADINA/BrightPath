import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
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
} from '@nestjs/swagger';
import { ExamsService } from './exams.service';
import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateExamSessionDto,
  UpdateExamSessionDto,
  CreateExamTimetableEntryDto,
  GenerateSeatingDto,
  ExamSessionsQueryDto,
} from './dto/exams.dto';

@ApiTags('Exams')
@ApiBearerAuth('supabase-jwt')
@Controller('exams')
@UseGuards(SupabaseGuard, RolesGuard)
export class ExamsController {
  constructor(private readonly examsService: ExamsService) {}

  // ============ SESSIONS ============

  @Post('sessions')
  @Roles(UserRole.ADMIN, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Create an exam session' })
  @ApiResponse({ status: 201, description: 'Exam session created' })
  createSession(@Body() dto: CreateExamSessionDto, @Req() req: Request) {
    return this.examsService.createSession(
      dto as unknown as Prisma.exam_sessionsUncheckedCreateInput,
      req.user?.sub ?? '',
    );
  }

  @Get('sessions')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'List exam sessions' })
  @ApiResponse({ status: 200, description: 'Exam session list' })
  findAllSessions(@Req() req: Request, @Query() query: ExamSessionsQueryDto) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.examsService.findAllSessions(tenantId, query.academic_year_id);
  }

  @Get('sessions/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
  )
  @ApiOperation({ summary: 'Get exam session by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findOneSession(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.examsService.findOneSession(id, req.user?.tenant_id ?? '');
  }

  @Patch('sessions/:id')
  @Roles(UserRole.ADMIN, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Update an exam session' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateSession(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateExamSessionDto,
    @Req() req: Request,
  ) {
    return this.examsService.updateSession(
      id,
      req.user?.tenant_id ?? '',
      dto as unknown as Prisma.exam_sessionsUncheckedUpdateInput,
    ); // DTO→Prisma type bridge
  }

  @Get('sessions/:id/statistics')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get statistics for an exam session' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getStatistics(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.examsService.getStatistics(id, req.user?.tenant_id ?? '');
  }

  // ============ TIMETABLE ============

  @Post('timetable')
  @Roles(UserRole.ADMIN, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Create an exam timetable entry' })
  @ApiResponse({ status: 201, description: 'Timetable entry created' })
  createTimetableEntry(
    @Body() dto: CreateExamTimetableEntryDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.examsService.createTimetableEntry(
      dto as unknown as Prisma.exam_timetable_entriesUncheckedCreateInput,
      tenantId,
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
  getTimetable(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.examsService.getTimetable(id, req.user?.tenant_id ?? '');
  }

  // ============ SEATING ============

  @Post('seating/generate')
  @Roles(UserRole.ADMIN, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Auto-generate seating arrangement for an exam' })
  @ApiResponse({ status: 201, description: 'Seating plan generated' })
  generateSeating(@Body() dto: GenerateSeatingDto) {
    return this.examsService.generateSeating(dto);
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
  getSeating(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.examsService.getSeating(id, req.user?.tenant_id ?? '');
  }

  @Get('student/:studentId/seating')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get seating assignment for a specific student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  getStudentSeating(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query('exam_session_id') examSessionId: string,
    @Req() req: Request,
  ) {
    return this.examsService.getStudentSeating(
      studentId,
      examSessionId,
      req.user?.tenant_id ?? '',
    );
  }
}
