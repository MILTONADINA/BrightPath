import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { requireStudentId } from './require-student-id.util';
import { PrimaryService } from './services/primary.service';
import {
  UpdateKCPEProgressDto,
  RecordReadingAssessmentDto,
} from './dto/institution.dto';

@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionPrimaryController {
  constructor(private readonly primaryService: PrimaryService) {}

  @Get('primary/kcpe-prep')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get KCPE preparation modules' })
  @ApiResponse({
    status: 200,
    description: 'KCPE modules returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getKCPEModules(
    @Request() req: AuthenticatedRequest,
    @Query('subject') subject?: string,
  ) {
    return this.primaryService.findAllModules(req.user.sub, subject);
  }

  @Get('primary/kcpe-progress')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get KCPE progress for a student' })
  @ApiResponse({
    status: 200,
    description: 'KCPE progress returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Parent not linked to this student',
  })
  getKCPEProgress(
    @Request() req: AuthenticatedRequest,
    @Query('student_id') studentId?: string,
  ) {
    // ParentChildGuard only constrains a student_id that IS supplied; when a
    // parent/student-only caller omits it the service drops the student filter
    // and would return EVERY child's progress tenant-wide. Require a student_id
    // for non-staff callers so that whole-tenant leak is closed.
    requireStudentId(req.authorizedRoles ?? req.userRoles, studentId);
    return this.primaryService.getProgress(req.user.sub, studentId);
  }

  @Patch('primary/kcpe-progress')
  @Roles(UserRole.STUDENT, UserRole.TEACHER)
  // Horizontal IDOR guard: upsert keys on body student_id which the service
  // only checks is in-tenant (not owned); ParentChildGuard reads it + enforces
  // isStudentSelf, mirroring the sibling GET so a STUDENT can't clobber a peer.
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Update KCPE progress' })
  @ApiResponse({
    status: 200,
    description: 'KCPE progress updated successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  updateKCPEProgress(
    @Request() req: AuthenticatedRequest,
    @Body() data: UpdateKCPEProgressDto,
  ) {
    return this.primaryService.updateProgress(
      req.user.sub,
      data as unknown as Record<string, unknown>,
    );
  }

  @Get('primary/kcpe-stats')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get KCPE statistics' })
  @ApiResponse({
    status: 200,
    description: 'KCPE statistics returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getKCPEStats(@Request() req: AuthenticatedRequest) {
    return this.primaryService.getStats(req.user.sub);
  }

  @Get('primary/reading-levels')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get reading levels' })
  @ApiResponse({
    status: 200,
    description: 'Reading levels returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getReadingLevels(
    @Request() req: AuthenticatedRequest,
    @Query('classId') classId?: string,
  ) {
    return this.primaryService.getReadingLevels(req.user.sub, classId);
  }

  @Post('primary/reading-levels')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Record a reading assessment' })
  @ApiResponse({
    status: 201,
    description: 'Reading assessment recorded successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  recordReadingAssessment(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordReadingAssessmentDto,
  ) {
    return this.primaryService.recordReadingAssessment(
      req.user.sub,
      data as unknown as Record<string, unknown>,
    );
  }
}
