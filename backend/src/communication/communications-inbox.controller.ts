import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { CommunicationsInboxService } from './communications-inbox.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { AppRole } from '../auth/app-roles';
import { commTenantOrThrow, COMM_ADMIN_ROLES } from './comm-admin.access';
import { requireActorId } from '../common/require-actor-id';

const INBOX_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.SCHOOL_OWNER,
  UserRole.TEACHER,
  UserRole.PARENT,
  UserRole.STUDENT,
];

/**
 * Roles allowed to read another recipient's inbox on-behalf via the
 * `parentProfileId` override. Strictly the communication-admin set
 * (admin/principal/owner). For every other INBOX_ROLES caller — TEACHER,
 * PARENT, STUDENT — the override is IGNORED and the recipient is derived
 * from the JWT sub. Fail closed.
 */
const INBOX_OVERRIDE_ROLES: readonly string[] = COMM_ADMIN_ROLES;

/**
 * The caller's TENANT-SCOPED normalized roles, attached to the request by
 * RolesGuard. Re-querying user_roles unscoped would let a role held in
 * ANOTHER tenant trip the override — so we consume the guard's value only.
 */
function inboxRoles(req: Request): readonly AppRole[] {
  return (req as Request & { userRoles?: AppRole[] }).userRoles ?? [];
}

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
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
    const sub = requireActorId(req.user?.sub);
    // SECURITY (IDOR): the `parentProfileId` query param is UNTRUSTED. Only an
    // admin/principal/owner (INBOX_OVERRIDE_ROLES, evaluated against the
    // tenant-scoped roles RolesGuard attached) may read another recipient's
    // inbox on-behalf. For a plain PARENT/STUDENT/TEACHER the override is
    // ignored and the recipient is derived strictly from the JWT sub — a
    // same-tenant caller can never enumerate another recipient's private
    // message subject/body. Fail closed.
    const tenantRoles = inboxRoles(req);
    const canOverride = tenantRoles.some((r) =>
      INBOX_OVERRIDE_ROLES.includes(r),
    );
    const pid = canOverride ? parentProfileId || sub : sub;
    if (!pid) return [];
    return this.inbox.unreadForParent(tenantId, pid);
  }

  @Get('announcements/student')
  @Roles(...INBOX_ROLES)
  @ApiOperation({ summary: 'School-wide announcements for a student' })
  studentAnnouncements(@Req() req: Request) {
    return this.inbox.studentAnnouncements(commTenantOrThrow(req));
  }
}
