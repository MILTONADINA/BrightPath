import { Controller, Get, UseGuards } from '@nestjs/common';
import { StatsService } from './stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

@Controller('analytics/dashboard')
@UseGuards(SupabaseGuard, RolesGuard)
export class DashboardController {
  constructor(private readonly statsService: StatsService) {}

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  getStats() {
    return this.statsService.getDashboardStats();
  }
}
