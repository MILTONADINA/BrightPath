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
import { Request } from 'express';
import { ParentsService } from './parents.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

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
  constructor(
    private readonly parentsService: ParentsService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Validates that a PARENT-role user can only access their own data.
   * Admin-level roles bypass this check.
   */
  private async validateParentAccess(
    userId: string,
    parentId: string,
  ): Promise<void> {
    const userRoles = await this.prisma.$queryRaw<Array<{ role: string }>>`
      SELECT role FROM user_roles WHERE user_id = ${userId}
    `;
    const roles = userRoles.map((r) => r.role);

    const isAdmin = roles.some((r) => ADMIN_BYPASS_ROLES.includes(r));
    if (isAdmin) return;

    // Non-admin: parentId must match the authenticated user's own ID
    if (parentId !== userId) {
      throw new ForbiddenException(
        'Parents can only access their own data',
      );
    }
  }

  @Get(':parentId/children')
  @ApiOperation({ summary: 'Get children for a parent' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getChildren(
    @Req() req: Request,
    @Param('parentId', ParseUUIDPipe) parentId: string,
  ) {
    await this.validateParentAccess(req.user?.sub ?? '', parentId);
    const tenantId = req.user?.tenant_id ?? '';
    return this.parentsService.getParentChildren(tenantId, parentId);
  }

  @Get(':parentId/linked-students')
  @ApiOperation({ summary: 'Get linked students for a parent' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getLinkedStudents(
    @Req() req: Request,
    @Param('parentId', ParseUUIDPipe) parentId: string,
  ) {
    await this.validateParentAccess(req.user?.sub ?? '', parentId);
    const tenantId = req.user?.tenant_id ?? '';
    return this.parentsService.getParentLinkedStudents(tenantId, parentId);
  }

  @Get(':parentId/children/active')
  @ApiOperation({ summary: 'Get active children for a parent' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getActiveChildren(
    @Req() req: Request,
    @Param('parentId', ParseUUIDPipe) parentId: string,
  ) {
    await this.validateParentAccess(req.user?.sub ?? '', parentId);
    const tenantId = req.user?.tenant_id ?? '';
    return this.parentsService.getParentChildrenActive(tenantId, parentId);
  }
}
