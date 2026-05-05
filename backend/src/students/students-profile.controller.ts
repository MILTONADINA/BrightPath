import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { IsArray, IsObject } from 'class-validator';
import { Prisma } from '@prisma/client';
import { StudentsService } from './students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

class BulkImportStudentsDto {
  @IsArray()
  students!: unknown[];
}

class CreateCounselingSessionDto {
  @IsObject()
  data!: Record<string, unknown>;
}

@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard)
export class StudentsProfileController {
  constructor(private readonly studentsService: StudentsService) {}

  @Get(':id/certificates')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get certificates for a student' })
  getCertificates(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.studentsService.getCertificates(id, req.user?.tenant_id ?? '');
  }

  @Get(':id/achievements')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get achievements for a student' })
  getAchievements(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.studentsService.getAchievements(id, req.user?.tenant_id ?? '');
  }

  @Get('counseling-sessions')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'List counseling sessions with optional filters' })
  getCounselingSessions(
    @Request() req: AuthenticatedRequest,
    @Query('studentId') studentId?: string,
    @Query('counselorId') counselorId?: string,
  ) {
    return this.studentsService.getCounselingSessions(
      req.user?.tenant_id ?? '',
      studentId,
      counselorId,
    );
  }

  @Get(':id/courses-count')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get number of courses a student is enrolled in' })
  getCoursesCount(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.studentsService.getCoursesCount(id, req.user?.tenant_id ?? '');
  }

  @Post('counseling-sessions')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a counseling session for a student' })
  @ApiResponse({ status: 201, description: 'Counseling session created' })
  createCounselingSession(
    @Body() dto: CreateCounselingSessionDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.studentsService.createCounselingSession(
      dto as unknown as Omit<
        Prisma.counseling_sessionsUncheckedCreateInput,
        'tenant_id'
      >,
      req.user.sub,
    );
  }

  @Get('by-profile/:profileId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({ summary: 'Get student record by user profile ID' })
  getByProfile(
    @Param('profileId', ParseUUIDPipe) profileId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.studentsService.getByProfile(
      profileId,
      req.user?.tenant_id ?? '',
    );
  }

  @Get('by-profile/:profileId/with-enrollments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({
    summary: 'Get student record with enrollments by profile ID',
  })
  getByProfileWithEnrollments(
    @Param('profileId', ParseUUIDPipe) profileId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.studentsService.getByProfileWithEnrollments(
      profileId,
      req.user?.tenant_id ?? '',
    );
  }

  @Get('by-profile/:profileId/id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get student ID by profile ID' })
  getStudentIdByProfile(
    @Param('profileId', ParseUUIDPipe) profileId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.studentsService.getStudentIdByProfile(
      profileId,
      req.user?.tenant_id ?? '',
    );
  }

  @Post('bulk-import')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Bulk import students' })
  @ApiResponse({ status: 201, description: 'Students imported' })
  bulkImportStudents(
    @Body() dto: BulkImportStudentsDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.studentsService.bulkImport(
      dto.students,
      req.user?.tenant_id ?? '',
      req.user?.sub ?? '',
    );
  }
}
