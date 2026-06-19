import {
  Controller,
  Get,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ParentsService } from './parents.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { AppRole } from '../auth/app-roles';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

/** Roles that bypass the parent-owns-own-data check */
const ADMIN_BYPASS_ROLES: readonly string[] = [
  UserRole.PLATFORM_ADMIN,
  UserRole.OWNER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
];

@ApiTags('Parents')
@ApiBearerAuth('supabase-jwt')
@Controller('parents')
@UseGuards(SupabaseGuard, RolesGuard)
export class ParentsController {
  constructor(private readonly parentsService: ParentsService) {}

  /**
   * Validates that a PARENT-role user can only access their own data.
   * Admin-level roles bypass this check.
   *
   * SECURITY (IDOR): the admin bypass MUST be evaluated against roles held in
   * the CALLER'S CURRENT TENANT only. We therefore consume the tenant-scoped,
   * normalized `req.userRoles` that RolesGuard attaches (it queries user_roles
   * filtered by the JWT tenant) instead of re-querying user_roles with no
   * tenant filter — the latter let an admin role held in ANOTHER tenant trip
   * the bypass and read any parentId's children in the current tenant.
   */
  private validateParentAccess(
    userId: string,
    parentId: string,
    tenantRoles: readonly AppRole[],
  ): void {
    const isAdmin = tenantRoles.some((r) => ADMIN_BYPASS_ROLES.includes(r));
    if (isAdmin) return;

    // Non-admin: parentId must match the authenticated user's own ID
    if (parentId !== userId) {
      throw new ForbiddenException('Parents can only access their own data');
    }
  }

  @Get(':parentId/children')
  @ApiOperation({ summary: 'Get children for a parent' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getChildren(
    @Req() req: AuthenticatedRequest,
    @Param('parentId', ParseUUIDPipe) parentId: string,
  ) {
    this.validateParentAccess(
      req.user?.sub ?? '',
      parentId,
      req.userRoles ?? [],
    );
    const tenantId = req.user?.tenant_id ?? '';
    return this.parentsService.getParentChildren(tenantId, parentId);
  }

  @Get(':parentId/linked-students')
  @ApiOperation({ summary: 'Get linked students for a parent' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getLinkedStudents(
    @Req() req: AuthenticatedRequest,
    @Param('parentId', ParseUUIDPipe) parentId: string,
  ) {
    this.validateParentAccess(
      req.user?.sub ?? '',
      parentId,
      req.userRoles ?? [],
    );
    const tenantId = req.user?.tenant_id ?? '';
    return this.parentsService.getParentLinkedStudents(tenantId, parentId);
  }

  @Get(':parentId/children/active')
  @ApiOperation({ summary: 'Get active children for a parent' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getActiveChildren(
    @Req() req: AuthenticatedRequest,
    @Param('parentId', ParseUUIDPipe) parentId: string,
  ) {
    this.validateParentAccess(
      req.user?.sub ?? '',
      parentId,
      req.userRoles ?? [],
    );
    const tenantId = req.user?.tenant_id ?? '';
    return this.parentsService.getParentChildrenActive(tenantId, parentId);
  }
}
