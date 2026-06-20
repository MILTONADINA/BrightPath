import { Controller, Get, UseGuards, Query, Request } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { TeacherService } from './teacher.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherGradesController {
  constructor(private readonly teacherService: TeacherService) {}

  @Get('cats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'List continuous assessment tests for a class and term',
  })
  @ApiResponse({ status: 200, description: 'List of CATs' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getCATs(
    @Request() req: AuthenticatedRequest,
    @Query('classId') classId?: string,
    @Query('termId') termId?: string,
  ) {
    return this.teacherService.getCATs(classId, termId, req.tenantId ?? '');
  }

  @Get('grade-status')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get grading status for a class subject' })
  @ApiResponse({ status: 200, description: 'Grading completion status' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getGradeStatus(
    @Request() req: AuthenticatedRequest,
    @Query('classId') classId: string,
    @Query('subjectId') subjectId: string,
  ) {
    return this.teacherService.getGradeStatus(
      classId,
      subjectId,
      req.tenantId ?? '',
    );
  }
}
