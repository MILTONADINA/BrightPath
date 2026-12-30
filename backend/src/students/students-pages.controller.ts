import {
  Controller,
  Get,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { StudentsPagesService } from './students-pages.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { StudentSchoolScopeGuard } from '../common/guards/school-scoped-resource.guards';
import { ApiStudentScopeResponses } from '../common/decorators/api-student-scope-responses.decorator';
import { isLearnerOnly } from '../grades/grades-learner-visibility.helper';

const READ_ROLES = [
  UserRole.TEACHER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.REGISTRAR,
  UserRole.PARENT,
  UserRole.STUDENT,
] as const;

/** Read-only detail-page feeds: activity log and current class section. */
@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard, StudentSchoolScopeGuard)
export class StudentsPagesController {
  constructor(private readonly service: StudentsPagesService) {}

  @Get(':id/activities')
  @Roles(...READ_ROLES)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: "A student's aggregated recent activity feed" })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiStudentScopeResponses('Recent activity returned')
  activities(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.activities(
      req.user.sub,
      id,
      isLearnerOnly(req.authorizedRoles ?? req.userRoles),
    );
  }

  @Get(':id/class-section')
  @Roles(...READ_ROLES)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: "A student's current class section id" })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiStudentScopeResponses('Current class section returned')
  classSection(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.classSection(req.user.sub, id);
  }
}
