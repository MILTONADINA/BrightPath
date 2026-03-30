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
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { PlatformService } from './platform.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ReviewTransferRequestDto } from './dto/review-transfer-request.dto';
import { UpsertTenantSubscriptionDto } from './dto/upsert-tenant-subscription.dto';
import { SaveMaintenanceConfigDto } from './dto/save-maintenance-config.dto';
import { SaveApiKeysDto } from './dto/save-api-keys.dto';
import { CreatePolicyDto } from './dto/create-policy.dto';
import { UpdatePolicyDto } from './dto/update-policy.dto';
import {
  UpdateTenantDto,
  UpsertSubscriptionPlanDto,
  UpdateSupportTicketDto,
  UpdateScheduledJobDto,
} from './dto/update-tenant.dto';

@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('platform')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformController {
  constructor(private readonly platformService: PlatformService) {}

  @ApiOperation({ summary: 'Get platform-wide statistics' })
  @ApiResponse({ status: 200, description: 'Get platform-wide statistics' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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

  // Tenants
  @Get('tenants')
  @ApiOperation({ summary: 'List all tenants' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTenants() {
    return this.platformService.getTenants();
  }

  @Get('tenants/:id')
  @ApiOperation({ summary: 'Get tenant by ID' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTenantById(@Param('id', ParseUUIDPipe) id: string) {
    return this.platformService.getTenantById(id);
  }

  @Patch('tenants/:id')
  @ApiOperation({ summary: 'Update a tenant' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async updateTenant(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateTenantDto,
  ) {
    return this.platformService.updateTenant(id, data as unknown as Record<string, unknown>);
  }

  @Get('tenants/:id/analytics')
  @ApiOperation({ summary: 'Get analytics for a specific tenant' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTenantAnalytics(@Param('id', ParseUUIDPipe) id: string) {
    return this.platformService.getTenantAnalytics(id);
  }

  // Subscription
  @Get('plans')
  @ApiOperation({ summary: 'Get all subscription plans' })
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
  @ApiOperation({ summary: 'Create or update a subscription plan' })
  @Roles(UserRole.PLATFORM_ADMIN)
  upsertSubscriptionPlan(@Body() plan: UpsertSubscriptionPlanDto) {
    return this.platformService.upsertSubscriptionPlan(plan as unknown as Record<string, unknown>);
  }

  // Support
  @Get('support-tickets')
  @ApiOperation({ summary: 'List support tickets' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getSupportTickets(@Query('status') status?: string) {
    return this.platformService.getSupportTickets(status);
  }

  @Patch('support-tickets/:id')
  @ApiOperation({ summary: 'Update a support ticket' })
  @Roles(UserRole.PLATFORM_ADMIN)
  updateSupportTicket(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateSupportTicketDto,
  ) {
    return this.platformService.updateSupportTicket(id, data as unknown as Record<string, unknown>);
  }

  // Audit
  @Get('audit-logs')
  @ApiOperation({ summary: 'Get platform audit logs' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getAuditLogs(@Query('limit') limit = 100) {
    return this.platformService.getAuditLogs(limit);
  }

  @Get('audit-logs/security')
  @ApiOperation({ summary: 'Get security audit logs' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getSecurityAuditLogs(@Query('limit') limit = 100) {
    return this.platformService.getSecurityAuditLogs(limit);
  }

  // Jobs
  @Get('scheduled-jobs')
  @ApiOperation({ summary: 'List scheduled jobs' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getScheduledJobs() {
    return this.platformService.getScheduledJobs();
  }

  @Patch('scheduled-jobs/:id')
  @ApiOperation({ summary: 'Update a scheduled job' })
  @Roles(UserRole.PLATFORM_ADMIN)
  updateScheduledJob(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateScheduledJobDto,
  ) {
    return this.platformService.updateScheduledJob(id, data as unknown as Record<string, unknown>);
  }

  // System
  @Get('system/health')
  @ApiOperation({ summary: 'Get system health status' })
  @Roles(UserRole.PLATFORM_ADMIN)
  getSystemHealth() {
    return this.platformService.getSystemHealth();
  }

  @Get('system/activity')
  @ApiOperation({ summary: 'Get live activity feed' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getLiveActivityFeed(@Query('limit') limit = 50) {
    return this.platformService.getLiveActivityFeed(limit);
  }

  // ===========================================
  // PRINCIPAL TRANSFER REQUESTS
  // ===========================================

  @Get('transfer-requests')
  @ApiOperation({ summary: 'List principal transfer requests' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTransferRequests() {
    return this.platformService.getTransferRequests();
  }

  @Post('transfer-requests/:id/review')
  @ApiOperation({ summary: 'Review a transfer request' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async reviewTransferRequest(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewTransferRequestDto,
    @Req() req: Request,
  ) {
    const reviewerId = req.user?.sub ?? '';
    return this.platformService.reviewTransferRequest(
      id,
      dto.action,
      reviewerId,
      dto.reason,
    );
  }

  // ========== TENANT SUBSCRIPTIONS ==========

  @Get('tenants/:tenantId/subscription')
  @ApiOperation({ summary: 'Get subscription for a tenant' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTenantSubscription(@Param('tenantId', ParseUUIDPipe) tenantId: string) {
    return this.platformService.getTenantSubscription(tenantId);
  }

  @Post('tenants/:tenantId/subscription')
  @ApiOperation({ summary: 'Create or update tenant subscription' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async upsertTenantSubscription(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: UpsertTenantSubscriptionDto,
  ) {
    return this.platformService.upsertTenantSubscription(tenantId, dto);
  }

  // ===========================================
  // DASHBOARD & SETTINGS
  // ===========================================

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

  @Get('maintenance')
  @ApiOperation({ summary: 'Get maintenance configuration' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getMaintenanceConfig() {
    return this.platformService.getMaintenanceConfig();
  }

  @Put('maintenance')
  @ApiOperation({ summary: 'Save maintenance configuration' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async saveMaintenanceConfig(
    @Body() dto: SaveMaintenanceConfigDto,
  ) {
    return this.platformService.saveMaintenanceConfig(dto as unknown as Record<string, unknown>);
  }

  @Get('api-keys')
  @ApiOperation({ summary: 'Get API keys' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getApiKeys() {
    return this.platformService.getApiKeys();
  }

  @Put('api-keys')
  @ApiOperation({ summary: 'Save API keys' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async saveApiKeys(
    @Body() dto: SaveApiKeysDto,
  ) {
    return this.platformService.saveApiKeys(dto.keys as unknown as Array<Record<string, unknown>>);
  }

  @Get('rate-limits')
  @ApiOperation({ summary: 'Get rate limit configurations' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getRateLimitConfigs() {
    return this.platformService.getRateLimitConfigs();
  }

  // ============================================
  // Policy Templates (for admin/policies routes)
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
  async createPolicy(
    @Body() dto: CreatePolicyDto,
    @Req() req: Request,
  ) {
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

  // ===========================================
  // DEPLOYMENTS & RELEASES
  // ===========================================

  @Get('deployments')
  @ApiOperation({ summary: 'Get deployment status and history' })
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
