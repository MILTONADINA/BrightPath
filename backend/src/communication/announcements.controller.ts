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
import { AnnouncementsService } from './announcements.service';
import { Prisma } from '@prisma/client';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

@Controller('communication/announcements')
@UseGuards(SupabaseGuard, RolesGuard)
export class AnnouncementsController {
  constructor(private readonly announcementsService: AnnouncementsService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  create(
    @Body() data: Prisma.announcementsUncheckedCreateInput,
    @Request() req: { user: { sub: string } },
  ) {
    return this.announcementsService.create(data, req.user.sub);
  }

  @Get()
  findAll(
    @Request() req: { user: { sub: string } },
    @Query('target_audience') targetAudience?: string,
  ) {
    return this.announcementsService.findAll(req.user.sub, targetAudience);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.announcementsService.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  update(
    @Param('id') id: string,
    @Body() data: Prisma.announcementsUpdateInput,
  ) {
    return this.announcementsService.update(id, data);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.announcementsService.remove(id);
  }
}
