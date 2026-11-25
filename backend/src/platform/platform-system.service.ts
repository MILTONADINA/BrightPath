import { Injectable, Optional } from '@nestjs/common';
import { PlatformAuditJobsService } from './platform-audit-jobs.service';
import { PlatformPoliciesService } from './platform-policies.service';
import { PlatformSettingsService } from './platform-settings.service';
import { PlatformTransfersService } from './platform-transfers.service';
import { TransferRequestsQueryDto } from './dto/transfer-requests-query.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  CUSTODY_NOT_EVALUATED,
  SessionCustodyReadinessService,
} from '../common/session-custody/session-custody-readiness.service';

@Injectable()
export class PlatformSystemService {
  // Expose cache so PlatformService spec can reach it via a cast on the service instance: .system.cache
  readonly cache: PlatformSettingsService['cache'];

  constructor(
    private readonly auditJobs: PlatformAuditJobsService,
    private readonly policies: PlatformPoliciesService,
    private readonly settings: PlatformSettingsService,
    private readonly transfers: PlatformTransfersService,
    @Optional()
    private readonly custody?: SessionCustodyReadinessService,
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
  getScheduledJobTenantId(id: string) {
    return this.auditJobs.getScheduledJobTenantId(id);
  }
  updateScheduledJob(id: string, data: Record<string, unknown>) {
    return this.auditJobs.updateScheduledJob(id, data);
  }

  // ===== SYSTEM HEALTH =====
  /** Operator-only; adds the feature 34 `custody` block (counts, never values). */
  async getSystemHealth() {
    const health = await this.auditJobs.getSystemHealth();
    const custody = this.custody
      ? await this.custody.getCustodyBlock()
      : CUSTODY_NOT_EVALUATED;
    return { ...health, custody };
  }
  getLiveActivityFeed(limit?: number) {
    return this.auditJobs.getLiveActivityFeed(limit);
  }

  // ===== SYSTEM SETTINGS (CACHE) =====
  getApiKeys() {
    return this.settings.getApiKeys();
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
    tenantId: string,
    action: 'approve' | 'reject',
    reviewerId: string,
    rejectionReason?: string,
  ) {
    return this.transfers.reviewTransferRequest(
      requestId,
      tenantId,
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
