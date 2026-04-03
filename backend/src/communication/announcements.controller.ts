import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  UseGuards,
  Query,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { AnnouncementsService } from './announcements.service';
import { CreateAnnouncementDto, UpdateAnnouncementDto } from './dto/announcement.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

@ApiTags('Announcements')
@ApiBearerAuth('supabase-jwt')
@Controller('communication/announcements')
@UseGuards(SupabaseGuard, RolesGuard)
export class AnnouncementsController {
  constructor(private readonly announcementsService: AnnouncementsService) {}

  @ApiOperation({ summary: 'Create announcement' })
  @ApiResponse({ status: 201, description: 'Create announcement' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post()
  @ApiOperation({ summary: 'Create an announcement' })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  create(
    @Body() data: CreateAnnouncementDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.announcementsService.create(data as unknown as Prisma.announcementsUncheckedCreateInput, req.user.sub);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.PARENT, UserRole.STUDENT, UserRole.HOD)
  @ApiOperation({ summary: 'List all announcements' })
  findAll(
    @Request() req: { user: { sub: string } },
    @Query('target_audience') targetAudience?: string,
  ) {
    return this.announcementsService.findAll(req.user.sub, 1, 25, targetAudience);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.PARENT, UserRole.STUDENT, UserRole.HOD)
  @ApiOperation({ summary: 'Get an announcement by ID' })
  findOne(
    @Param('id') id: string,
    @Request() req: { user: { tenant_id?: string } },
  ) {
    return this.announcementsService.findOne(id, req.user.tenant_id ?? '');
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an announcement' })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  update(
    @Param('id') id: string,
    @Body() data: UpdateAnnouncementDto,
    @Request() req: { user: { tenant_id?: string } },
  ) {
    return this.announcementsService.update(id, data as unknown as Prisma.announcementsUpdateInput, req.user.tenant_id ?? '');
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an announcement' })
  @Roles(UserRole.ADMIN)
  remove(
    @Param('id') id: string,
    @Request() req: { user: { tenant_id?: string } },
  ) {
    return this.announcementsService.remove(id, req.user.tenant_id ?? '');
  }
}
