import {
  Controller,
  Get,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AppRole, APP_ROLES } from '../auth/app-roles';
import { StaffByUserService } from './staff-by-user.service';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * Roles permitted to resolve the staff record of a user OTHER than themselves
 * (HR-equivalent admin/leadership). A plain TEACHER/HOD may only resolve their
 * own staff id — prevents IDOR enumeration of in-tenant staff records.
 */
const PRIVILEGED_LOOKUP_ROLES: readonly AppRole[] = [
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.OWNER,
  APP_ROLES.SCHOOL_OWNER,
  APP_ROLES.ORG_ADMIN,
  APP_ROLES.PLATFORM_ADMIN,
];

/**
 * Resolves the staff record for an auth user id. Registered before
 * StaffController so its static `by-user/:userId` route is matched ahead of
 * StaffController's `@Get(':id')` catch-all.
 */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class StaffByUserController {
  constructor(private readonly staffByUser: StaffByUserService) {}

  @Get('teachers')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.HOD)
  @ApiOperation({
    summary: 'List teaching staff for the tenant as { id, full_name }',
  })
  @ApiResponse({ status: 200, description: 'List of teaching staff returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  listTeachers(@Req() req: Request & { user?: { tenant_id?: string } }) {
    return this.staffByUser.listTeachers(requireTenantId(req.user?.tenant_id));
  }

  @Get('by-user/:userId')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.TEACHER,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get the staff record for an auth user id' })
  @ApiResponse({ status: 200, description: 'Staff record or null' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findByUserId(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req()
    req: Request & {
      user?: { sub: string; tenant_id?: string };
      userRoles?: AppRole[];
    },
  ) {
    // Self-or-privileged: a non-admin (e.g. plain TEACHER/HOD) may only resolve
    // their OWN staff record. Looking up another user's staff id requires an
    // HR-equivalent role. Tenant scope still applies in the service.
    if (userId !== req.user?.sub) {
      const roles = req.userRoles ?? [];
      const privileged = roles.some((r) => PRIVILEGED_LOOKUP_ROLES.includes(r));
      if (!privileged) {
        throw new ForbiddenException(
          'Not permitted to resolve another user’s staff record',
        );
      }
    }
    return this.staffByUser.findByUserId(
      userId,
      requireTenantId(req.user?.tenant_id),
    );
  }
}
