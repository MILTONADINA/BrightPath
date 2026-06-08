import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { CommunicationsInboxService } from './communications-inbox.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { commTenantOrThrow } from './comm-admin.access';

const INBOX_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.SCHOOL_OWNER,
  UserRole.TEACHER,
  UserRole.PARENT,
  UserRole.STUDENT,
];

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@Controller('communications')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationsInboxController {
  constructor(private readonly inbox: CommunicationsInboxService) {}

  @Get('messages/unread')
  @Roles(...INBOX_ROLES)
  @ApiOperation({ summary: "A parent's unread messages" })
  @ApiQuery({ name: 'parentProfileId', required: false })
  unread(
    @Req() req: Request,
    @Query('parentProfileId') parentProfileId?: string,
  ) {
    const tenantId = commTenantOrThrow(req);
    const pid = parentProfileId || req.user?.sub || '';
    if (!pid) return [];
    return this.inbox.unreadForParent(tenantId, pid);
  }

  @Get('announcements/student')
  @Roles(...INBOX_ROLES)
  @ApiOperation({ summary: 'School-wide announcements for a student' })
  @ApiQuery({ name: 'studentId', required: false })
  studentAnnouncements(@Req() req: Request) {
    return this.inbox.studentAnnouncements(commTenantOrThrow(req));
  }
}
