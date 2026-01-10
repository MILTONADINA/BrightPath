import { Controller, Get, Param, Query, UseGuards, Req } from '@nestjs/common';
import { DepartmentsService } from './departments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
// RolesGuard import removed - not used
import { Request } from 'express';

@Controller('departments')
@UseGuards(SupabaseGuard)
export class DepartmentsController {
  constructor(private readonly departmentsService: DepartmentsService) {}

  @Get()
  findAll(@Query('schoolId') schoolId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id;
    return this.departmentsService.findAll(tenantId, schoolId);
  }

  @Get(':id/stats')
  getStats(@Param('id') id: string) {
    return this.departmentsService.getStats(id);
  }
}
