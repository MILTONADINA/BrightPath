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
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { requireStudentId } from './require-student-id.util';
import { JssService } from './services/jss.service';
import {
  JoinClubDto,
  CreateClubDto,
  UpdateClubDto,
  LeaveClubDto,
} from './dto/institution.dto';

@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionJssClubsController {
  constructor(private readonly jssService: JssService) {}

  @Get('junior-secondary/clubs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'List student clubs' })
  @ApiResponse({ status: 200, description: 'Clubs returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getStudentClubs(
    @Request() req: AuthenticatedRequest,
    @Query('category') category?: string,
  ) {
    return this.jssService.getClubs(req.user.sub, category);
  }

  @Get('junior-secondary/club-memberships')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get club memberships' })
  @ApiResponse({
    status: 200,
    description: 'Club memberships returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Parent/student not linked to this student',
  })
  getClubMemberships(
    @Request() req: AuthenticatedRequest,
    @Query('clubId') clubId?: string,
    @Query('studentId') studentId?: string,
  ) {
    // Each membership row eager-joins students→profiles (classmate PII). The
    // service drops the student filter when studentId is omitted and would
    // return EVERY classmate's memberships tenant-wide, while ParentChildGuard
    // only constrains a studentId that IS supplied. Require a studentId for
    // non-staff callers so that whole-tenant PII leak is closed. Mirrors the
    // jss/career-interests + jss/practical-scores + primary/kcpe-progress
    // pattern (round-30 sweep).
    requireStudentId(req.authorizedRoles ?? req.userRoles, studentId);
    return this.jssService.getClubMemberships(req.user.sub, clubId, studentId);
  }

  @Post('junior-secondary/clubs/join')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  // Horizontal IDOR guard: joinClub keys the membership on body student_id and
  // only tenant-checks it, so a STUDENT could enroll a peer. ParentChildGuard
  // reads req.body.student_id + enforces isStudentSelf (staff pass through).
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Join a club' })
  @ApiResponse({ status: 201, description: 'Joined club successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  joinClub(@Request() req: AuthenticatedRequest, @Body() data: JoinClubDto) {
    return this.jssService.joinClub(req.user.sub, data);
  }

  @Post('junior-secondary/clubs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a club' })
  @ApiResponse({ status: 201, description: 'Club created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createClub(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateClubDto,
  ) {
    return this.jssService.createClub(req.user.sub, data);
  }

  @Patch('junior-secondary/clubs/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update a club' })
  @ApiResponse({ status: 200, description: 'Club updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Club not found' })
  updateClub(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateClubDto,
  ) {
    return this.jssService.updateClub(req.user.sub, id, data);
  }

  @Delete('junior-secondary/clubs/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Delete a club' })
  @ApiResponse({ status: 200, description: 'Club deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Club not found' })
  deleteClub(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.jssService.deleteClub(req.user.sub, id);
  }

  @Post('junior-secondary/clubs/leave')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  // Horizontal IDOR guard: leaveClub deletes the membership keyed on body
  // student_id and only tenant-checks it, so a STUDENT could un-enroll a peer.
  // ParentChildGuard reads req.body.student_id + enforces isStudentSelf.
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Leave a club' })
  @ApiResponse({ status: 201, description: 'Left club successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  leaveClub(@Request() req: AuthenticatedRequest, @Body() data: LeaveClubDto) {
    return this.jssService.leaveClub(req.user.sub, data);
  }
}
