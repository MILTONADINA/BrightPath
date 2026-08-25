import { Injectable } from '@nestjs/common';
import { PlatformAuditJobsService } from './platform-audit-jobs.service';
import { PlatformPoliciesService } from './platform-policies.service';
import { PlatformSettingsService } from './platform-settings.service';
import { PlatformTransfersService } from './platform-transfers.service';
import { TransferRequestsQueryDto } from './dto/transfer-requests-query.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

@Injectable()
export class PlatformSystemService {
  // Expose cache so PlatformService spec can reach it via a cast on the service instance: .system.cache
  readonly cache: PlatformSettingsService['cache'];

  constructor(
    private readonly auditJobs: PlatformAuditJobsService,
    private readonly policies: PlatformPoliciesService,
    private readonly settings: PlatformSettingsService,
    private readonly transfers: PlatformTransfersService,
  ) {
    this.cache = settings.cache;
  }

  // ===== AUDIT LOGS =====
  getAuditLogs(limit?: number) {
    return this.auditJobs.getAuditLogs(limit);
  }
  getSecurityAuditLogs(limit?: number, after?: string) {
    return this.auditJobs.getSecurityAuditLogs(limit, after);
  }

  // ===== SCHEDULED JOBS =====
  getScheduledJobs() {
    return this.auditJobs.getScheduledJobs();
  }
  updateScheduledJob(id: string, data: Record<string, unknown>) {
    return this.auditJobs.updateScheduledJob(id, data);
  }

  // ===== SYSTEM HEALTH =====
  getSystemHealth() {
    return this.auditJobs.getSystemHealth();
  }
  getLiveActivityFeed(limit?: number) {
    return this.auditJobs.getLiveActivityFeed(limit);
  }

  // ===== SYSTEM SETTINGS (CACHE) =====
  getMaintenanceConfig() {
    return this.settings.getMaintenanceConfig();
  }
  saveMaintenanceConfig(config: Record<string, unknown>) {
    return this.settings.saveMaintenanceConfig(config);
  }
  getRateLimitConfigs() {
    return this.settings.getRateLimitConfigs();
  }
  saveRateLimitConfigs(configs: Array<Record<string, unknown>>) {
    return this.settings.saveRateLimitConfigs(configs);
  }
  updateRateLimitConfig(id: string, patch: Record<string, unknown>) {
    return this.settings.updateRateLimitConfig(id, patch);
  }
  getApiKeys() {
    return this.settings.getApiKeys();
  }
  saveApiKeys(keys: Array<Record<string, unknown>>) {
    return this.settings.saveApiKeys(keys);
  }

  // ===== PRINCIPAL TRANSFERS =====
  getTransferRequests(query: TransferRequestsQueryDto) {
    return this.transfers.getTransferRequests(
      query.limit,
      query.after,
      query.status,
    );
  }
  reviewTransferRequest(
    requestId: string,
    action: 'approve' | 'reject',
    reviewerId: string,
    rejectionReason?: string,
  ) {
    return this.transfers.reviewTransferRequest(
      requestId,
      action,
      reviewerId,
      rejectionReason,
    );
  }

  // ===== POLICIES =====
  getPolicies(tenantId: string, actorScope?: ActorOrganizationScope) {
    return this.policies.getPolicies(tenantId, actorScope);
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
    return this.policies.createPolicy(tenantId, userId, data, actorScope);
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
    return this.policies.updatePolicy(id, tenantId, data, actorScope);
  }
  deletePolicy(
    id: string,
    tenantId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.policies.deletePolicy(id, tenantId, actorScope);
  }
}
