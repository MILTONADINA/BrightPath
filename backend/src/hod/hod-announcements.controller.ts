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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  CommSendPermission,
  CommSendPermissionGuard,
} from '../communication/comm-send-permission.guard';
import { CreateHodAnnouncementDto } from './dto/create-announcement.dto';
import { HodService } from './hod.service';

@ApiTags('HOD')
@ApiBearerAuth('supabase-jwt')
@Controller('hod')
@UseGuards(SupabaseGuard, RolesGuard)
export class HodAnnouncementsController {
  constructor(private readonly hodService: HodService) {}

  @Get('department/:id/announcements')
  @ApiOperation({ summary: 'List department announcements' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  find(@Param('id', ParseUUIDPipe) departmentId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const authorId = req.user?.sub ?? '';
    return this.hodService.findDepartmentAnnouncements(
      departmentId,
      authorId,
      tenantId,
      { userId: authorId, roles: req.userRoles },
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
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const authorId = req.user?.sub ?? '';
    return this.hodService.createAnnouncement(
      {
        tenantId,
        departmentId,
        authorId,
        title: dto.title,
        content: dto.content,
        targetAudience: dto.target_audience,
      },
      { userId: authorId, roles: req.userRoles },
    );
  }
}
