import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import {
  CommSendPermission,
  CommSendPermissionGuard,
} from '../communication/comm-send-permission.guard';
import { CreateHodAnnouncementDto } from './dto/create-announcement.dto';
import { HodService } from './hod.service';
import type { HodCaller } from './hod-headship';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('HOD')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('hod')
@UseGuards(SupabaseGuard, RolesGuard)
export class HodAnnouncementsController {
  constructor(private readonly hodService: HodService) {}

  @Get('department/:id/announcements')
  @ApiOperation({ summary: 'List department announcements' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  find(
    @Param('id', ParseUUIDPipe) departmentId: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const authorId = requireActorId(req.user?.sub);
    return this.hodService.findDepartmentAnnouncements(
      departmentId,
      authorId,
      tenantId,
      this.caller(req),
    );
  }

  @Post('department/:id/announcements')
  @UseGuards(CommSendPermissionGuard)
  @CommSendPermission({ kind: 'broadcast', channel: 'in_app' })
  @ApiOperation({ summary: 'Create a governed department announcement' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  create(
    @Param('id', ParseUUIDPipe) departmentId: string,
    @Body() dto: CreateHodAnnouncementDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const authorId = requireActorId(req.user?.sub);
    return this.hodService.createAnnouncement(
      {
        tenantId,
        departmentId,
        authorId,
        title: dto.title,
        content: dto.content,
        targetAudience: dto.target_audience,
      },
      this.caller(req),
    );
  }

  private caller(req: RoleScopedRequest): HodCaller {
    const caller: HodCaller = {
      userId: requireActorId(req.user?.sub),
      roles: req.userRoles,
    };
    if (req.authorizedRoleRows !== undefined) {
      caller.roleRows = req.authorizedRoleRows;
    }
    return caller;
  }
}
