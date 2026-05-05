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
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { JssService } from './services/jss.service';
import {
  CreatePracticalAssessmentDto,
  RecordPracticalScoreDto,
  CreateCareerActivityDto,
  RecordCareerInterestDto,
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
    @Request() req: AuthenticatedRequest,
    @Query('subject') subject?: string,
  ) {
    return this.jssService.findAllAssessments(req.user.sub, subject);
  }

  @Post('jss/practical-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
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
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get JSS subject pathways' })
  @ApiResponse({
    status: 200,
    description: 'Subject pathways returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getSubjectPathways(@Request() req: AuthenticatedRequest) {
    return this.jssService.getSubjectPathways(req.user.sub);
  }

  @Get('jss/practical-scores')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  @ApiOperation({ summary: 'Get JSS practical scores' })
  @ApiResponse({
    status: 200,
    description: 'Practical scores returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getJSSScores(
    @Request() req: AuthenticatedRequest,
    @Query('assessment_id') assessmentId?: string,
    @Query('student_id') studentId?: string,
  ) {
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
    return this.jssService.recordScore(req.user.sub, data);
  }

  @Get('jss/career-exploration')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.STUDENT)
  @ApiOperation({ summary: 'List career exploration activities' })
  @ApiResponse({
    status: 200,
    description: 'Career activities returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getCareerActivities(
    @Request() req: AuthenticatedRequest,
    @Query('category') category?: string,
  ) {
    return this.jssService.findAllCareerActivities(req.user.sub, category);
  }

  @Post('jss/career-exploration')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a career exploration activity' })
  @ApiResponse({
    status: 201,
    description: 'Career activity created successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createCareerActivity(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateCareerActivityDto,
  ) {
    return this.jssService.createCareerActivity(req.user.sub, data);
  }

  @Get('jss/career-interests')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  @ApiOperation({ summary: 'Get career interests' })
  @ApiResponse({
    status: 200,
    description: 'Career interests returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getCareerInterests(
    @Request() req: AuthenticatedRequest,
    @Query('student_id') studentId?: string,
  ) {
    return this.jssService.getCareerInterests(req.user.sub, studentId);
  }

  @Post('jss/career-interests')
  @Roles(UserRole.STUDENT, UserRole.TEACHER)
  @ApiOperation({ summary: 'Record a career interest' })
  @ApiResponse({
    status: 201,
    description: 'Career interest recorded successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  recordCareerInterest(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordCareerInterestDto,
  ) {
    return this.jssService.recordCareerInterest(req.user.sub, data);
  }
}
