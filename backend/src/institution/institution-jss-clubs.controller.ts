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
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { requireStudentId } from './require-student-id.util';
import { JssService } from './services/jss.service';
import {
  CreateClubDto,
  JoinClubDto,
  LeaveClubDto,
  UpdateClubDto,
} from './dto/institution.dto';
import { ListJssClubsQueryDto } from './dto/list-jss-clubs-query.dto';

@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionJssClubsController {
  constructor(private readonly jssService: JssService) {}

  @Get('junior-secondary/clubs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.STUDENT)
  @ApiOperation({ summary: 'List student clubs' })
  @ApiResponse({ status: 200, description: 'Clubs returned successfully' })
  getStudentClubs(
    @Request() req: RoleScopedRequest,
    @Query() query: ListJssClubsQueryDto = new ListJssClubsQueryDto(),
  ) {
    return this.jssService.getClubs(
      req.user.sub,
      query.category,
      query.page ?? 1,
      query.limit ?? 100,
      query.search,
      req.organizationScope,
    );
  }

  @Get('junior-secondary/club-memberships')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get club memberships' })
  @ApiResponse({
    status: 403,
    description: 'Parent/student not linked to this student',
  })
  getClubMemberships(
    @Request() req: RoleScopedRequest,
    @Query('clubId') clubId?: string,
    @Query('studentId') studentId?: string,
  ) {
    requireStudentId(req.authorizedRoles ?? req.userRoles, studentId);
    return this.jssService.getClubMemberships(
      req.user.sub,
      clubId,
      studentId,
      req.organizationScope,
    );
  }

  @Post('junior-secondary/clubs/join')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Join a club' })
  @ApiResponse({ status: 201, description: 'Joined club successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  joinClub(@Request() req: RoleScopedRequest, @Body() data: JoinClubDto) {
    return this.jssService.joinClub(req.user.sub, data, req.organizationScope);
  }

  @Post('junior-secondary/clubs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a club' })
  @ApiResponse({ status: 201, description: 'Club created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  createClub(@Request() req: RoleScopedRequest, @Body() data: CreateClubDto) {
    return this.jssService.createClub(
      req.user.sub,
      data,
      req.organizationScope,
    );
  }

  @Patch('junior-secondary/clubs/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update a club' })
  @ApiResponse({ status: 200, description: 'Club updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 404, description: 'Club not found' })
  updateClub(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateClubDto,
  ) {
    return this.jssService.updateClub(
      req.user.sub,
      id,
      data,
      req.organizationScope,
    );
  }

  @Delete('junior-secondary/clubs/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Delete a club' })
  @ApiResponse({ status: 200, description: 'Club deleted successfully' })
  @ApiResponse({ status: 404, description: 'Club not found' })
  deleteClub(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.jssService.deleteClub(req.user.sub, id, req.organizationScope);
  }

  @Post('junior-secondary/clubs/leave')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Leave a club' })
  @ApiResponse({ status: 201, description: 'Left club successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  leaveClub(@Request() req: RoleScopedRequest, @Body() data: LeaveClubDto) {
    return this.jssService.leaveClub(req.user.sub, data, req.organizationScope);
  }
}
