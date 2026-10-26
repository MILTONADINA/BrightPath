import {
  Controller,
  Get,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { ParentsService } from './parents.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { PrismaService } from '../prisma/prisma.service';
import { resolveParentReadOrganizationIds } from './parents-access-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Parents')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('parents')
@UseGuards(SupabaseGuard, RolesGuard)
export class ParentsController {
  constructor(
    private readonly parentsService: ParentsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get(':parentId/children')
  @ApiOperation({ summary: 'Get children for a parent' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getChildren(
    @Req() req: AuthenticatedRequest,
    @Param('parentId', ParseUUIDPipe) parentId: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const organizationIds = await resolveParentReadOrganizationIds(
      this.prisma,
      requireActorId(req.user?.sub),
      parentId,
      tenantId,
    );
    return organizationIds
      ? this.parentsService.getParentChildren(
          tenantId,
          parentId,
          organizationIds,
        )
      : this.parentsService.getParentChildren(tenantId, parentId);
  }

  @Get(':parentId/linked-students')
  @ApiOperation({ summary: 'Get linked students for a parent' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getLinkedStudents(
    @Req() req: AuthenticatedRequest,
    @Param('parentId', ParseUUIDPipe) parentId: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const organizationIds = await resolveParentReadOrganizationIds(
      this.prisma,
      requireActorId(req.user?.sub),
      parentId,
      tenantId,
    );
    return organizationIds
      ? this.parentsService.getParentLinkedStudents(
          tenantId,
          parentId,
          organizationIds,
        )
      : this.parentsService.getParentLinkedStudents(tenantId, parentId);
  }

  @Get(':parentId/children/active')
  @ApiOperation({ summary: 'Get active children for a parent' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getActiveChildren(
    @Req() req: AuthenticatedRequest,
    @Param('parentId', ParseUUIDPipe) parentId: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const organizationIds = await resolveParentReadOrganizationIds(
      this.prisma,
      requireActorId(req.user?.sub),
      parentId,
      tenantId,
    );
    return organizationIds
      ? this.parentsService.getParentChildrenActive(
          tenantId,
          parentId,
          organizationIds,
        )
      : this.parentsService.getParentChildrenActive(tenantId, parentId);
  }
}
