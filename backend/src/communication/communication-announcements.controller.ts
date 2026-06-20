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
} from '@nestjs/swagger';
import { CommunicationService } from './communication.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import type { AuthenticatedRequest } from '../types/express';
import {
  CommAnnouncementsQueryDto,
  CommCreateAnnouncementDto,
  CommUpdateAnnouncementDto,
} from './dto/comm-announcements.dto';

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@Controller('communication')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationAnnouncementsController {
  constructor(private readonly communicationService: CommunicationService) {}

  // ============ ANNOUNCEMENTS ============

  @Get('announcements')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'List announcements with optional filters' })
  @ApiResponse({ status: 200, description: 'Announcement list' })
  async getAnnouncements(
    @Request() req: AuthenticatedRequest,
    @Query() query: CommAnnouncementsQueryDto,
    @Query() pagination: PaginationQueryDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    const userId = req.user?.sub || req.user?.userId || '';
    return this.communicationService.getAnnouncements(
      tenantId,
      userId,
      req.userRoles ?? [],
      query,
      pagination.page ?? 1,
      pagination.limit ?? 25,
    );
  }

  @Post('announcements')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a new announcement' })
  @ApiResponse({ status: 201, description: 'Announcement created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  async createAnnouncement(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CommCreateAnnouncementDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    const createdBy = req.user?.sub || req.user?.userId || '';
    return this.communicationService.createAnnouncement({
      ...dto,
      tenant_id: tenantId,
      created_by: createdBy,
    });
  }

  @Get('announcements/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get a single announcement by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Announcement details' })
  @ApiResponse({ status: 404, description: 'Announcement not found' })
  async getAnnouncement(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = req.user?.tenant_id || '';
    return this.communicationService.getAnnouncement(
      id,
      tenantId,
      req.userRoles ?? [],
    );
  }

  @Patch('announcements/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update an announcement' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Announcement updated' })
  async updateAnnouncement(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CommUpdateAnnouncementDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    return this.communicationService.updateAnnouncement(id, dto, tenantId);
  }

  @Delete('announcements/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete an announcement' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Announcement deleted' })
  async deleteAnnouncement(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = req.user?.tenant_id || '';
    return this.communicationService.deleteAnnouncement(id, tenantId);
  }
}
