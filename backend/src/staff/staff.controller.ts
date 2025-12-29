import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { StaffService } from './staff.service';
import { Prisma } from '@prisma/client';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateStaffDto } from './dto/create-staff.dto';

@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  create(
    @Body() data: CreateStaffDto,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.staffService.create(data, req.user?.sub || '', req.user?.tenant_id);
  }

  @Get()
  @Roles(UserRole.ADMIN)
  findAll() {
    return this.staffService.findAll();
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  findOne(@Param('id') id: string) {
    return this.staffService.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(@Param('id') id: string, @Body() data: Prisma.staffUpdateInput) {
    return this.staffService.update(id, data);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.staffService.remove(id);
  }
}
