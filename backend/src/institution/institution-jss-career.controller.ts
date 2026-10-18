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
import { JssService } from './services/jss.service';
import {
  CreateCareerActivityDto,
  RecordCareerInterestDto,
} from './dto/institution.dto';

@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionJssCareerController {
  constructor(private readonly jssService: JssService) {}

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
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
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
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get career interests' })
  @ApiResponse({
    status: 200,
    description: 'Career interests returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Parent not linked to this student',
  })
  getCareerInterests(
    @Request() req: RoleScopedRequest,
    @Query('student_id') studentId?: string,
  ) {
    // ParentChildGuard only constrains a student_id that IS supplied; when a
    // parent/student-only caller omits it the service drops the student filter
    // and would return EVERY child's interests tenant-wide. Require a student_id
    // for non-staff callers so that whole-tenant leak is closed.
    requireStudentId(req.authorizedRoles ?? req.userRoles, studentId);
    return this.jssService.getCareerInterests(
      req.user.sub,
      studentId,
      req.authorizedRoleRows,
    );
  }

  @Post('jss/career-interests')
  @Roles(UserRole.STUDENT, UserRole.TEACHER)
  // Preserve the request-level self/child check. The service independently
  // pairs route-authorizing role rows with the target student's organization,
  // which also closes mixed-role staff bypasses and guards direct service use.
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Record a career interest' })
  @ApiResponse({
    status: 201,
    description: 'Career interest recorded successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Student may only record their own career interest',
  })
  recordCareerInterest(
    @Request() req: RoleScopedRequest,
    @Body() data: RecordCareerInterestDto,
  ) {
    return this.jssService.recordCareerInterest(
      req.user.sub,
      data,
      req.authorizedRoleRows,
    );
  }
}
