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
import type { SubscriptionActivationInput } from './platform-subscription-activation.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  logSuccessfulScheduledJobUpdate,
  logSupportTicketUpdate,
  logTenantUpdate,
} from './platform-audit.helper';
@Injectable()
export class PlatformService {
  constructor(
    private stats: PlatformStatsService,
    private tenants: PlatformTenantsService,
    private billing: PlatformBillingService,
    private system: PlatformSystemService,
    private audit: AuditService,
  ) {}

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

  getTenants(limit?: number, search?: string, after?: string) {
    return this.tenants.getTenants(limit, search, after);
  }
  getTenantById(id: string) {
    return this.tenants.getTenantById(id);
  }
  async updateTenant(id: string, data: UpdateTenantDto, userId?: string) {
    const result = await this.tenants.updateTenant(id, data);
    logTenantUpdate(this.audit, id, { ...data }, userId);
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
    data: SubscriptionActivationInput,
  ) {
    return this.tenants.upsertTenantSubscription(tenantId, data);
  }

  getAllPlans() {
    return this.billing.getAllPlans();
  }
  upsertSubscriptionPlan(plan: UpsertSubscriptionPlanDto) {
    return this.billing.upsertSubscriptionPlan(plan);
  }
  getSupportTickets(query: {
    status?: string;
    search?: string;
    limit?: number;
    after?: string;
  }) {
    return this.billing.getSupportTickets(query);
  }
  async updateSupportTicket(
    id: string,
    data: Record<string, unknown>,
    userId?: string,
  ) {
    const result = await this.billing.updateSupportTicket(id, data);
    if (result.success) {
      const tenantId = await this.billing.getSupportTicketTenantId(id);
      logSupportTicketUpdate(this.audit, tenantId, id, data, userId);
    }
    return result;
  }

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
    const tenantId = result?.success
      ? await this.system.getScheduledJobTenantId(id)
      : null;
    logSuccessfulScheduledJobUpdate(
      this.audit,
      result?.success,
      tenantId,
      id,
      data,
      userId,
    );
    return result;
  }
  getSystemHealth() {
    return this.system.getSystemHealth();
  }
  getLiveActivityFeed(limit?: number) {
    return this.system.getLiveActivityFeed(limit);
  }
  getApiKeys() {
    return this.system.getApiKeys();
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
  getPolicies(tenantId: string, actorScope?: ActorOrganizationScope) {
    return this.system.getPolicies(tenantId, actorScope);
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
    actorScope?: ActorOrganizationScope,
  ) {
    return this.system.createPolicy(tenantId, userId, data, actorScope);
  }
  updatePolicy(
    id: string,
    tenantId: string,
    data: Partial<{
      name: string;
      description: string;
      template_data: Record<string, unknown>;
    }>,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.system.updatePolicy(id, tenantId, data, actorScope);
  }
  deletePolicy(
    id: string,
    tenantId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.system.deletePolicy(id, tenantId, actorScope);
  }
}
