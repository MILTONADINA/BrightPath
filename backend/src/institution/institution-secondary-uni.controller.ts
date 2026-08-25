import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseIntPipe,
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
} from './dto/institution.dto';
import { listUniApps } from './institution-secondary-uni-query.helper';

@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionSecondaryUniController {
  constructor(private readonly secondaryService: SecondaryService) {}
  @Get('secondary/university-applications')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.STUDENT)
  @ApiOperation({ summary: 'List university applications' })
  @ApiResponse({ status: 200, description: 'Applications returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getUniversityApplications(
    @Request() req: AuthenticatedRequest,
    @Query('studentId', new ParseUUIDPipe({ optional: true }))
    studentId?: string,
    @Query('status') status?: string,
  ) {
    return listUniApps(this.secondaryService, req, studentId, status);
  }

  @Post('secondary/university-applications')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.STUDENT)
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
      req.authorizedRoles ?? req.userRoles,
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
      req.authorizedRoles ?? req.userRoles,
    );
  }

  @Get('secondary/career-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List all career assessments for the tenant' })
  @ApiResponse({ status: 200, description: 'Career assessments returned' })
  listCareerAssessments(
    @Request() req: AuthenticatedRequest,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.secondaryService.listCareerAssessments(req.user.sub, limit);
  }

  @Get('secondary/career-assessments/stats')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Career-counseling summary stats for the tenant' })
  @ApiResponse({ status: 200, description: 'Career counseling stats returned' })
  getCareerStats(@Request() req: AuthenticatedRequest) {
    return this.secondaryService.getCareerStats(req.user.sub);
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
    return this.secondaryService.getCareerAssessments(
      req.user.sub,
      studentId,
      req.authorizedRoles ?? req.userRoles,
    );
  }

  @Post('secondary/career-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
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
}
