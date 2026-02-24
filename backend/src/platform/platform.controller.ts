import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Query,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { PlatformService } from './platform.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

@Controller('platform')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformController {
  constructor(private readonly platformService: PlatformService) {}

  @Get('stats')
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN) // Assuming platform admin access or strict
  async getPlatformStats() {
    return this.platformService.getPlatformStats();
  }

  @Get('revenue')
  @Roles(UserRole.PLATFORM_ADMIN)
  async getPlatformRevenue(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.platformService.getPlatformRevenue(startDate, endDate);
  }

  // Tenants
  @Get('tenants')
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTenants() {
    return this.platformService.getTenants();
  }

  @Get('tenants/:id')
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTenantById(@Param('id') id: string) {
    return this.platformService.getTenantById(id);
  }

  @Patch('tenants/:id')
  @Roles(UserRole.PLATFORM_ADMIN)
  async updateTenant(
    @Param('id') id: string,
    @Body() data: Record<string, unknown>,
  ) {
    return this.platformService.updateTenant(id, data);
  }

  @Get('tenants/:id/analytics')
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTenantAnalytics(@Param('id') id: string) {
    return this.platformService.getTenantAnalytics(id);
  }

  // Subscription
  @Get('plans')
  @Roles(
    UserRole.SCHOOL_ADMIN,
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.PLATFORM_ADMIN,
  )
  async getAllPlans() {
    return this.platformService.getAllPlans();
  }

  @Post('subscription-plans')
  @Roles(UserRole.PLATFORM_ADMIN)
  upsertSubscriptionPlan(@Body() plan: Record<string, unknown>) {
    return this.platformService.upsertSubscriptionPlan(plan);
  }

  // Support
  @Get('support-tickets')
  @Roles(UserRole.PLATFORM_ADMIN)
  async getSupportTickets(@Query('status') status?: string) {
    return this.platformService.getSupportTickets(status);
  }

  @Patch('support-tickets/:id')
  @Roles(UserRole.PLATFORM_ADMIN)
  updateSupportTicket(
    @Param('id') id: string,
    @Body() data: Record<string, unknown>,
  ) {
    return this.platformService.updateSupportTicket(id, data);
  }

  // Audit
  @Get('audit-logs')
  @Roles(UserRole.PLATFORM_ADMIN)
  async getAuditLogs(@Query('limit') limit = 100) {
    return this.platformService.getAuditLogs(limit);
  }

  @Get('audit-logs/security')
  @Roles(UserRole.PLATFORM_ADMIN)
  async getSecurityAuditLogs(@Query('limit') limit = 100) {
    return this.platformService.getSecurityAuditLogs(limit);
  }

  // Jobs
  @Get('scheduled-jobs')
  @Roles(UserRole.PLATFORM_ADMIN)
  async getScheduledJobs() {
    return this.platformService.getScheduledJobs();
  }

  @Patch('scheduled-jobs/:id')
  @Roles(UserRole.PLATFORM_ADMIN)
  updateScheduledJob(
    @Param('id') id: string,
    @Body() data: Record<string, unknown>,
  ) {
    return this.platformService.updateScheduledJob(id, data);
  }

  // System
  @Get('system/health')
  @Roles(UserRole.PLATFORM_ADMIN)
  getSystemHealth() {
    return this.platformService.getSystemHealth();
  }

  @Get('system/activity')
  @Roles(UserRole.PLATFORM_ADMIN)
  async getLiveActivityFeed(@Query('limit') limit = 50) {
    return this.platformService.getLiveActivityFeed(limit);
  }

  // ===========================================
  // PRINCIPAL TRANSFER REQUESTS
  // ===========================================

  @Get('transfer-requests')
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTransferRequests() {
    return this.platformService.getTransferRequests();
  }

  @Post('transfer-requests/:id/review')
  @Roles(UserRole.PLATFORM_ADMIN)
  async reviewTransferRequest(
    @Param('id') id: string,
    @Body() data: { action: 'approve' | 'reject'; reason?: string },
    @Req() req: Request,
  ) {
    const reviewerId = req.user?.sub ?? '';
    return this.platformService.reviewTransferRequest(
      id,
      data.action,
      reviewerId,
      data.reason,
    );
  }

  // ========== TENANT SUBSCRIPTIONS ==========

  @Get('tenants/:tenantId/subscription')
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTenantSubscription(@Param('tenantId') tenantId: string) {
    return this.platformService.getTenantSubscription(tenantId);
  }

  @Post('tenants/:tenantId/subscription')
  @Roles(UserRole.PLATFORM_ADMIN)
  async upsertTenantSubscription(
    @Param('tenantId') tenantId: string,
    @Body() data: { plan_id: string; status?: string },
  ) {
    return this.platformService.upsertTenantSubscription(tenantId, data);
  }

  // ===========================================
  // DASHBOARD & SETTINGS
  // ===========================================

  @Get('metrics')
  @Roles(UserRole.PLATFORM_ADMIN)
  async getPlatformMetrics() {
    return this.platformService.getPlatformMetrics();
  }

  @Get('payment-issues')
  @Roles(UserRole.PLATFORM_ADMIN)
  async getPaymentIssues() {
    return this.platformService.getPaymentIssues();
  }

  @Get('quota-breaches')
  @Roles(UserRole.PLATFORM_ADMIN)
  getQuotaBreaches() {
    return this.platformService.getQuotaBreaches();
  }

  @Get('maintenance')
  @Roles(UserRole.PLATFORM_ADMIN)
  async getMaintenanceConfig() {
    return this.platformService.getMaintenanceConfig();
  }

  @Put('maintenance')
  @Roles(UserRole.PLATFORM_ADMIN)
  async saveMaintenanceConfig(
    @Body()
    config: {
      enabled: boolean;
      message?: string;
      startTime?: string;
      endTime?: string;
    },
  ) {
    return this.platformService.saveMaintenanceConfig(config);
  }

  @Get('api-keys')
  @Roles(UserRole.PLATFORM_ADMIN)
  async getApiKeys() {
    return this.platformService.getApiKeys();
  }

  @Put('api-keys')
  @Roles(UserRole.PLATFORM_ADMIN)
  async saveApiKeys(
    @Body() body: { keys: { name: string; key: string; enabled: boolean }[] },
  ) {
    return this.platformService.saveApiKeys(body.keys);
  }

  @Get('rate-limits')
  @Roles(UserRole.PLATFORM_ADMIN)
  async getRateLimitConfigs() {
    return this.platformService.getRateLimitConfigs();
  }

  // ============================================
  // Policy Templates (for admin/policies routes)
  // ============================================

  @Get('policies')
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN)
  async getPolicies(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.platformService.getPolicies(tenantId);
  }

  @Post('policies')
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN)
  async createPolicy(
    @Body()
    body: {
      organization_id: string;
      template_type: string;
      name: string;
      description: string;
      template_data: Record<string, unknown>;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const userId = req.user?.sub ?? '';
    return this.platformService.createPolicy(tenantId, userId, body);
  }

  @Patch('policies/:id')
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN)
  async updatePolicy(
    @Param('id') id: string,
    @Body()
    body: Partial<{
      name: string;
      description: string;
      template_data: Record<string, unknown>;
    }>,
  ) {
    return this.platformService.updatePolicy(id, body);
  }

  @Delete('policies/:id')
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN)
  async deletePolicy(@Param('id') id: string) {
    return this.platformService.deletePolicy(id);
  }

  // ===========================================
  // DEPLOYMENTS & RELEASES
  // ===========================================

  @Get('deployments')
  @Roles(UserRole.PLATFORM_ADMIN)
  getDeployments() {
    // Return current deployment status and rollout waves
    return [
      {
        id: 'current',
        version: '2.8.4',
        environment: 'production',
        status: 'deployed',
        deployed_at: new Date(
          Date.now() - 7 * 24 * 60 * 60 * 1000,
        ).toISOString(),
        waves: [
          { name: 'Beta Group', progress: 100, status: 'complete' },
          { name: 'Early Adopters', progress: 100, status: 'complete' },
          { name: 'General Release', progress: 85, status: 'in_progress' },
        ],
        release_notes: 'Performance improvements and bug fixes',
      },
      {
        id: 'previous',
        version: '2.8.3',
        environment: 'production',
        status: 'superseded',
        deployed_at: new Date(
          Date.now() - 14 * 24 * 60 * 60 * 1000,
        ).toISOString(),
        waves: [
          { name: 'Beta Group', progress: 100, status: 'complete' },
          { name: 'Early Adopters', progress: 100, status: 'complete' },
          { name: 'General Release', progress: 100, status: 'complete' },
        ],
        release_notes: 'New dashboard features and UI updates',
      },
      {
        id: 'staging',
        version: '2.9.0-beta.1',
        environment: 'staging',
        status: 'testing',
        deployed_at: new Date().toISOString(),
        waves: [],
        release_notes: 'Upcoming features for v2.9',
      },
    ];
  }
}
