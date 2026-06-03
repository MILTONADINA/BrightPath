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
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { PlatformService } from './platform.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreatePolicyDto } from './dto/create-policy.dto';
import { UpdatePolicyDto } from './dto/update-policy.dto';

@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('platform')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformController {
  constructor(private readonly platformService: PlatformService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Get platform-wide statistics' })
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN)
  async getPlatformStats() {
    return this.platformService.getPlatformStats();
  }

  @Get('revenue')
  @ApiOperation({ summary: 'Get platform revenue data' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getPlatformRevenue(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.platformService.getPlatformRevenue(startDate, endDate);
  }

  @Get('metrics')
  @ApiOperation({ summary: 'Get platform metrics' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getPlatformMetrics() {
    return this.platformService.getPlatformMetrics();
  }

  @Get('payment-issues')
  @ApiOperation({ summary: 'Get payment issues' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getPaymentIssues() {
    return this.platformService.getPaymentIssues();
  }

  @Get('quota-breaches')
  @ApiOperation({ summary: 'Get quota breaches' })
  @Roles(UserRole.PLATFORM_ADMIN)
  getQuotaBreaches() {
    return this.platformService.getQuotaBreaches();
  }

  // ============================================
  // Policy Templates
  // ============================================

  @Get('policies')
  @ApiOperation({ summary: 'Get policy templates' })
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN)
  async getPolicies(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.platformService.getPolicies(tenantId);
  }

  @Post('policies')
  @ApiOperation({ summary: 'Create a policy' })
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN)
  async createPolicy(@Body() dto: CreatePolicyDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const userId = req.user?.sub ?? '';
    return this.platformService.createPolicy(tenantId, userId, dto);
  }

  @Patch('policies/:id')
  @ApiOperation({ summary: 'Update a policy' })
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN)
  async updatePolicy(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePolicyDto,
  ) {
    return this.platformService.updatePolicy(id, dto);
  }

  @Delete('policies/:id')
  @ApiOperation({ summary: 'Delete a policy' })
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN)
  async deletePolicy(@Param('id', ParseUUIDPipe) id: string) {
    return this.platformService.deletePolicy(id);
  }
}
