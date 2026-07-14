import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TeacherInboxService } from './teacher-inbox.service';
import { TeacherLimitQueryDto } from './dto/teacher-limit-query.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const READ_ROLES = [
  UserRole.TEACHER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
] as const;

/** Teacher communications: inbox messages and the teacher's sent history. */
@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherInboxController {
  constructor(private readonly service: TeacherInboxService) {}

  @Get('messages')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: "The teacher's inbox messages" })
  messages(
    @Query() query: TeacherLimitQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.messages(req.user.sub, query.limit);
  }

  @Get('notifications/sent')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: "The teacher's sent-notification history" })
  sentNotifications(@Req() req: AuthenticatedRequest) {
    // senderId is derived from the JWT, never trusted from the query string.
    return this.service.sentNotifications(req.user.sub);
  }
}
