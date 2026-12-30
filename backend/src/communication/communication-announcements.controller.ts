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
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { CommunicationService } from './communication.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CommAnnouncementsQueryDto,
  CommCreateAnnouncementDto,
  CommUpdateAnnouncementDto,
} from './dto/comm-announcements.dto';
import {
  CommCapabilityRouteGuard,
  CommSendPermission,
  CommSendPermissionGuard,
  RequireCommCapability,
} from './comm-send-permission.guard';
import { ANNOUNCEMENT_READER_ROLES } from './communication-announcement-roles.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('communication')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationAnnouncementsController {
  constructor(private readonly communicationService: CommunicationService) {}

  // ============ ANNOUNCEMENTS ============

  @Get('announcements')
  @Roles(...ANNOUNCEMENT_READER_ROLES)
  @ApiOperation({ summary: 'List announcements with optional filters' })
  @ApiResponse({ status: 200, description: 'Announcement list' })
  async getAnnouncements(
    @Request() req: RoleScopedRequest,
    @Query() query: CommAnnouncementsQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const userId = requireActorId(req.user?.sub || req.user?.userId);
    return this.communicationService.getAnnouncements(
      tenantId,
      userId,
      req.userRoles ?? [],
      query,
      query.page ?? 1,
      query.limit ?? 25,
      req.authorizedRoleRows ?? [],
    );
  }

  @Post('announcements')
  @UseGuards(CommSendPermissionGuard)
  @CommSendPermission({ kind: 'broadcast', channel: 'in_app' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a new announcement' })
  @ApiResponse({ status: 201, description: 'Announcement created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  async createAnnouncement(
    @Request() req: RoleScopedRequest,
    @Body() dto: CommCreateAnnouncementDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const createdBy = requireActorId(req.user?.sub || req.user?.userId);
    const announcement = { ...dto, tenant_id: tenantId, created_by: createdBy };
    return this.communicationService.createAnnouncement(
      announcement,
      req.authorizedRoleRows ?? [],
    );
  }

  @Get('announcements/:id')
  @Roles(...ANNOUNCEMENT_READER_ROLES)
  @ApiOperation({ summary: 'Get a single announcement by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Announcement details' })
  @ApiResponse({ status: 404, description: 'Announcement not found' })
  async getAnnouncement(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.communicationService.getAnnouncement(
      id,
      tenantId,
      req.userRoles ?? [],
      requireActorId(req.user?.sub ?? req.user?.userId),
      req.authorizedRoleRows ?? [],
    );
  }

  @Patch('announcements/:id')
  // FR-024: publish, audience and content changes are send steps.
  @UseGuards(CommCapabilityRouteGuard)
  @RequireCommCapability('communication.broadcast.send')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update an announcement' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Announcement updated' })
  async updateAnnouncement(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CommUpdateAnnouncementDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.communicationService.updateAnnouncement(
      id,
      dto,
      tenantId,
      req.authorizedRoleRows ?? [],
    );
  }

  @Delete('announcements/:id')
  @UseGuards(CommCapabilityRouteGuard)
  @RequireCommCapability('communication.broadcast.send')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete an announcement' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Announcement deleted' })
  async deleteAnnouncement(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const rows = req.authorizedRoleRows ?? [];
    return this.communicationService.deleteAnnouncement(id, tenantId, rows);
  }
}
