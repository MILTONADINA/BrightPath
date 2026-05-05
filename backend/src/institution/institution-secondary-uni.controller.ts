import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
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
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SecondaryService } from './services/secondary.service';
import {
  CreateUniversityApplicationDto,
  UpdateUniversityApplicationDto,
  CreateCareerAssessmentDto,
  RegisterSubjectCombinationDto,
  WithdrawSubjectCombinationDto,
} from './dto/institution.dto';

@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionSecondaryUniController {
  constructor(private readonly secondaryService: SecondaryService) {}

  @Get('secondary/university-applications')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'List university applications' })
  @ApiResponse({
    status: 200,
    description: 'University applications returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getUniversityApplications(
    @Request() req: AuthenticatedRequest,
    @Query('studentId') studentId?: string,
    @Query('status') status?: string,
  ) {
    return this.secondaryService.getUniversityApplications(
      req.user.sub,
      studentId,
      status,
    );
  }

  @Post('secondary/university-applications')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Create a university application' })
  @ApiResponse({
    status: 201,
    description: 'University application created successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createUniversityApplication(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateUniversityApplicationDto,
  ) {
    return this.secondaryService.createUniversityApplication(
      req.user.sub,
      data,
    );
  }

  @Patch('secondary/university-applications/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Update a university application' })
  @ApiResponse({
    status: 200,
    description: 'University application updated successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Application not found' })
  updateUniversityApplication(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateUniversityApplicationDto,
  ) {
    return this.secondaryService.updateUniversityApplication(
      req.user.sub,
      id,
      data,
    );
  }

  @Get('secondary/students/:studentId/career-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get career assessments for a student' })
  @ApiResponse({
    status: 200,
    description: 'Career assessments returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getCareerAssessments(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.secondaryService.getCareerAssessments(req.user.sub, studentId);
  }

  @Post('secondary/career-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a career assessment' })
  @ApiResponse({
    status: 201,
    description: 'Career assessment created successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createCareerAssessment(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateCareerAssessmentDto,
  ) {
    return this.secondaryService.createCareerAssessment(req.user.sub, data);
  }

  @Get('secondary/course-registrations')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get student subject registrations' })
  @ApiResponse({
    status: 200,
    description: 'Subject registrations returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getStudentSubjectRegistrations(
    @Request() req: AuthenticatedRequest,
    @Query('studentId') studentId?: string,
  ) {
    return this.secondaryService.getStudentSubjectRegistrations(
      req.user.sub,
      studentId,
    );
  }

  @Post('secondary/course-registrations')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Register for a subject combination' })
  @ApiResponse({
    status: 201,
    description: 'Subject combination registered successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  registerSubjectCombination(
    @Request() req: AuthenticatedRequest,
    @Body() data: RegisterSubjectCombinationDto,
  ) {
    return this.secondaryService.registerSubjectCombination(req.user.sub, data);
  }

  @Delete('secondary/course-registrations')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Withdraw from a subject combination' })
  @ApiResponse({
    status: 200,
    description: 'Subject combination withdrawn successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  withdrawSubjectCombination(
    @Request() req: AuthenticatedRequest,
    @Body() data: WithdrawSubjectCombinationDto,
  ) {
    return this.secondaryService.withdrawSubjectCombination(req.user.sub, data);
  }
}
