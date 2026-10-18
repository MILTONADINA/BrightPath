import {
  Controller,
  Get,
  Post,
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
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { requireStudentId } from './require-student-id.util';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { JssService } from './services/jss.service';
import {
  CreatePracticalAssessmentDto,
  RecordPracticalScoreDto,
} from './dto/institution.dto';

@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionJssController {
  constructor(private readonly jssService: JssService) {}

  @Get('jss/practical-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.STUDENT)
  @ApiOperation({ summary: 'List JSS practical assessments' })
  @ApiResponse({
    status: 200,
    description: 'Practical assessments returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getJSSAssessments(
    @Request() req: RoleScopedRequest,
    @Query('subject') subject?: string,
  ) {
    return this.jssService.findAllAssessments(req.user.sub, subject);
  }

  @Post('jss/practical-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a JSS practical assessment' })
  @ApiResponse({
    status: 201,
    description: 'Practical assessment created successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createJSSAssessment(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreatePracticalAssessmentDto,
  ) {
    return this.jssService.createAssessment(req.user.sub, data);
  }

  @Get('jss/subject-pathways')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get JSS subject pathways' })
  @ApiResponse({
    status: 200,
    description: 'Subject pathways returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getSubjectPathways(
    @Request() req: RoleScopedRequest,
    @Query() query: PaginationQueryDto = new PaginationQueryDto(),
  ) {
    return this.jssService.getSubjectPathways(
      req.user.sub,
      query.page ?? 1,
      query.limit ?? 100,
      req.organizationScope,
    );
  }

  @Get('jss/practical-scores')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get JSS practical scores' })
  @ApiResponse({
    status: 200,
    description: 'Practical scores returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Parent not linked to this student',
  })
  getJSSScores(
    @Request() req: AuthenticatedRequest,
    @Query('assessment_id') assessmentId?: string,
    @Query('student_id') studentId?: string,
  ) {
    // ParentChildGuard only constrains a student_id that IS supplied; when a
    // parent/student-only caller omits it the service drops the student filter
    // and would return EVERY child's scores tenant-wide. Require a student_id
    // for non-staff callers so that whole-tenant leak is closed.
    requireStudentId(req.authorizedRoles ?? req.userRoles, studentId);
    return this.jssService.getScores(req.user.sub, assessmentId, studentId);
  }

  @Post('jss/practical-scores')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Record a JSS practical score' })
  @ApiResponse({
    status: 201,
    description: 'Practical score recorded successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  recordJSSScore(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordPracticalScoreDto,
  ) {
    return this.jssService.recordScore(req.user.sub, data, req.userRoles);
  }
}
