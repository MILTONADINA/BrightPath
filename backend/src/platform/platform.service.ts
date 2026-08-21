import { Injectable } from '@nestjs/common';
import { PlatformStatsService } from './platform-stats.service';
import { PlatformTenantsService } from './platform-tenants.service';
import { PlatformBillingService } from './platform-billing.service';
import { PlatformSystemService } from './platform-system.service';
import { AuditService } from '../audit/audit.service';
import {
  UpdateTenantDto,
  UpsertSubscriptionPlanDto,
} from './dto/update-tenant.dto';
import { TransferRequestsQueryDto } from './dto/transfer-requests-query.dto';
@Injectable()
export class PlatformService {
  constructor(
    private stats: PlatformStatsService,
    private tenants: PlatformTenantsService,
    private billing: PlatformBillingService,
    private system: PlatformSystemService,
    private audit: AuditService,
  ) {}

  // Stats
  getPlatformStats() {
    return this.stats.getPlatformStats();
  }
  getPlatformRevenue(startDate: string, endDate: string) {
    return this.stats.getPlatformRevenue(startDate, endDate);
  }
  getPlatformMetrics() {
    return this.stats.getPlatformMetrics();
  }
  getPaymentIssues() {
    return this.stats.getPaymentIssues();
  }
  getQuotaBreaches() {
    return this.stats.getQuotaBreaches();
  }

  // Tenants
  getTenants(limit?: number, search?: string, after?: string) {
    return this.tenants.getTenants(limit, search, after);
  }
  getTenantById(id: string) {
    return this.tenants.getTenantById(id);
  }
  // R72-05: typed allowlist DTO (not Record<string,unknown> — a DTO class has
  // no index signature, so the controller's UpdateTenantDto wouldn't assign).
  async updateTenant(id: string, data: UpdateTenantDto, userId?: string) {
    const result = await this.tenants.updateTenant(id, data);
    this.audit.log({
      tenantId: id,
      userId: userId ?? '',
      action: 'UPDATE',
      resourceType: 'Tenant',
      resourceId: id,
      // spread → object literal (implicit index signature) for changes:Record.
      changes: { ...data },
    });
    return result;
  }
  getTenantAnalytics(tenantId: string) {
    return this.tenants.getTenantAnalytics(tenantId);
  }
  getTenantSubscription(tenantId: string) {
    return this.tenants.getTenantSubscription(tenantId);
  }
  upsertTenantSubscription(
    tenantId: string,
    data: { plan_id: string; status?: string },
  ) {
    return this.tenants.upsertTenantSubscription(tenantId, data);
  }

  // Billing
  getAllPlans() {
    return this.billing.getAllPlans();
  }
  upsertSubscriptionPlan(plan: UpsertSubscriptionPlanDto) {
    return this.billing.upsertSubscriptionPlan(plan);
  }
  getSupportTickets(status?: string) {
    return this.billing.getSupportTickets(status);
  }
  async updateSupportTicket(
    id: string,
    data: Record<string, unknown>,
    userId?: string,
  ) {
    const result = await this.billing.updateSupportTicket(id, data);
    this.audit.log({
      tenantId: '',
      userId: userId ?? '',
      action: 'UPDATE',
      resourceType: 'SupportTicket',
      resourceId: id,
      changes: data,
    });
    return result;
  }

  // System
  getAuditLogs(limit?: number) {
    return this.system.getAuditLogs(limit);
  }
  getSecurityAuditLogs(limit?: number, after?: string) {
    return this.system.getSecurityAuditLogs(limit, after);
  }
  getScheduledJobs() {
    return this.system.getScheduledJobs();
  }
  async updateScheduledJob(
    id: string,
    data: Record<string, unknown>,
    userId?: string,
  ) {
    const result = await this.system.updateScheduledJob(id, data);
    // R113-05: this logged unconditionally. updateScheduledJob returns a
    // soft-fail envelope ({success:false}) rather than throwing, so while the
    // write was silently failing on a phantom column the audit trail recorded
    // every one of those non-changes as an applied UPDATE. A trail that asserts
    // changes the database rejected is worse than no trail at all.
    if (result?.success)
      this.audit.log({ tenantId: '', userId: userId ?? '', action: 'UPDATE', resourceType: 'ScheduledJob', resourceId: id, changes: data }); // prettier-ignore
    return result;
  }
  getSystemHealth() {
    return this.system.getSystemHealth();
  }
  getLiveActivityFeed(limit?: number) {
    return this.system.getLiveActivityFeed(limit);
  }
  getMaintenanceConfig() {
    return this.system.getMaintenanceConfig();
  }
  saveMaintenanceConfig(config: Record<string, unknown>) {
    return this.system.saveMaintenanceConfig(config);
  }
  getRateLimitConfigs() {
    return this.system.getRateLimitConfigs();
  }
  saveRateLimitConfigs(configs: Array<Record<string, unknown>>) {
    return this.system.saveRateLimitConfigs(configs);
  }
  updateRateLimitConfig(id: string, patch: Record<string, unknown>) {
    return this.system.updateRateLimitConfig(id, patch);
  }
  getApiKeys() {
    return this.system.getApiKeys();
  }
  saveApiKeys(keys: Array<Record<string, unknown>>) {
    return this.system.saveApiKeys(keys);
  }
  getTransferRequests(query: TransferRequestsQueryDto) {
    return this.system.getTransferRequests(query);
  }
  reviewTransferRequest(
    requestId: string,
    action: 'approve' | 'reject',
    reviewerId: string,
    rejectionReason?: string,
  ) {
    return this.system.reviewTransferRequest(
      requestId,
      action,
      reviewerId,
      rejectionReason,
    );
  }
  getPolicies(tenantId: string) {
    return this.system.getPolicies(tenantId);
  }
  createPolicy(
    tenantId: string,
    userId: string,
    data: {
      organization_id: string;
      template_type: string;
      name: string;
      description: string;
      template_data: Record<string, unknown>;
    },
  ) {
    return this.system.createPolicy(tenantId, userId, data);
  }
  updatePolicy(
    id: string,
    tenantId: string,
    data: Partial<{
      name: string;
      description: string;
      template_data: Record<string, unknown>;
    }>,
  ) {
    return this.system.updatePolicy(id, tenantId, data);
  }
  deletePolicy(id: string, tenantId: string) {
    return this.system.deletePolicy(id, tenantId);
  }
}
