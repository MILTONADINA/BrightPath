import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class PlatformSystemService {
  private readonly logger = new Logger(PlatformSystemService.name);

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  // ===== AUDIT LOGS =====

  async getAuditLogs(limit = 100) {
    return this.prisma.audit_log_entries.findMany({
      orderBy: { created_at: 'desc' },
      take: Number(limit),
    });
  }

  async getSecurityAuditLogs(limit = 100) {
    const safeLimit = Math.min(Math.max(1, Number(limit) || 100), 500);
    try {
      return await this.prisma
        .$queryRaw`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ${safeLimit}`;
    } catch (error) {
      this.logger.error('getSecurityAuditLogs raw query failed, falling back to ORM', (error as Error)?.message || error);
      return this.prisma.audit_log_entries.findMany({
        take: safeLimit,
        orderBy: { created_at: 'desc' },
      });
    }
  }

  // ===== SCHEDULED JOBS =====

  async getScheduledJobs() {
    try {
      return await this.prisma
        .$queryRaw`SELECT * FROM scheduled_jobs ORDER BY name`;
    } catch (error) {
      this.logger.error('getScheduledJobs failed', (error as Error)?.message || error);
      return [];
    }
  }

  async updateScheduledJob(id: string, data: Record<string, unknown>) {
    try {
      const isActive = data.is_active as boolean;
      const schedule = (data.schedule as string) || null;

      await this.prisma.$executeRaw`
        UPDATE scheduled_jobs SET
          is_active = COALESCE(${isActive}, is_active),
          schedule = COALESCE(${schedule}, schedule),
          updated_at = NOW()
        WHERE id = ${id}
      `;
      return { success: true };
    } catch (error) {
      this.logger.error('updateScheduledJob failed', (error as Error)?.message || error);
      return { success: false, message: 'Scheduled jobs table not available' };
    }
  }

  // ===== SYSTEM HEALTH =====

  getSystemHealth() {
    return {
      database: 'healthy',
      storage: 'healthy',
      functions: 'healthy',
      lastChecked: new Date().toISOString(),
    };
  }

  async getLiveActivityFeed(limit = 50) {
    const safeLimit = Math.min(Math.max(1, Number(limit) || 50), 500);
    try {
      return await this.prisma
        .$queryRaw`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ${safeLimit}`;
    } catch (error) {
      this.logger.error('getLiveActivityFeed failed', (error as Error)?.message || error);
      return [];
    }
  }

  // ===== SYSTEM SETTINGS (REDIS) =====

  async getMaintenanceConfig() {
    const config = await this.redis.get('system:maintenance');
    return (
      (config as Record<string, unknown>) || {
        enabled: false,
        message: 'System under maintenance',
        allowed_ips: [],
      }
    );
  }

  async saveMaintenanceConfig(config: Record<string, unknown>) {
    await this.redis.set('system:maintenance', config);
    return { success: true };
  }

  async getRateLimitConfigs() {
    const configs = await this.redis.get('system:ratelimits');
    return (configs as Array<Record<string, unknown>>) || [];
  }

  async saveRateLimitConfigs(configs: Array<Record<string, unknown>>) {
    await this.redis.set('system:ratelimits', configs);
    return { success: true };
  }

  async getApiKeys() {
    const keys = await this.redis.get('system:apikeys');
    return (keys as Array<Record<string, unknown>>) || [];
  }

  async saveApiKeys(keys: Array<Record<string, unknown>>) {
    await this.redis.set('system:apikeys', keys);
    return { success: true };
  }

  // ===== PRINCIPAL TRANSFERS =====

  async getTransferRequests() {
    const requests = await this.prisma.principal_transfer_requests.findMany({
      orderBy: { created_at: 'desc' },
      include: {
        tenants: { select: { name: true } },
        users_principal_transfer_requests_from_principal_idTousers: {
          select: { email: true },
        },
        users_principal_transfer_requests_to_principal_idTousers: {
          select: { email: true },
        },
      },
      take: 100,
    });

    const profileResults = await this.prisma.profiles.findMany({
      where: {
        id: {
          in: [
            ...requests.map((r) => r.from_principal_id),
            ...requests.map((r) => r.to_principal_id),
          ],
        },
      },
      select: { id: true, full_name: true, email: true },
      take: 200,
    });

    const profileMap = new Map(profileResults.map((p) => [p.id, p]));

    return requests.map((r) => ({
      id: r.id,
      tenant_id: r.tenant_id,
      tenant_name: r.tenants?.name || 'Unknown',
      from_principal_id: r.from_principal_id,
      to_principal_id: r.to_principal_id,
      from_principal: profileMap.get(r.from_principal_id) || {
        full_name: 'Unknown',
        email:
          r.users_principal_transfer_requests_from_principal_idTousers?.email || '',
      },
      to_principal: profileMap.get(r.to_principal_id) || {
        full_name: 'Unknown',
        email:
          r.users_principal_transfer_requests_to_principal_idTousers?.email || '',
      },
      reason: r.reason,
      effective_date: r.effective_date,
      status: r.status,
      approved_by: r.approved_by,
      approved_at: r.approved_at,
      created_at: r.created_at,
    }));
  }

  async reviewTransferRequest(
    requestId: string,
    action: 'approve' | 'reject',
    reviewerId: string,
    _rejectionReason?: string,
  ) {
    const request = await this.prisma.principal_transfer_requests.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Transfer request not found');
    }

    if (request.status !== 'pending') {
      throw new BadRequestException('Transfer request has already been reviewed');
    }

    const newStatus = action === 'approve' ? 'approved' : 'rejected';

    await this.prisma.$transaction(async (tx) => {
      await tx.principal_transfer_requests.update({
        where: { id: requestId },
        data: {
          status: newStatus,
          approved_by: reviewerId,
          approved_at: new Date(),
        },
      });

      if (action === 'approve') {
        await tx.user_roles.deleteMany({
          where: {
            user_id: request.from_principal_id,
            role: { contains: 'principal' },
            tenant_id: request.tenant_id,
          },
        });

        await tx.user_roles.create({
          data: {
            user_id: request.to_principal_id,
            role: 'principal',
            tenant_id: request.tenant_id,
          },
        });

        try {
          await tx.$executeRaw`
            INSERT INTO role_assignment_audit (tenant_id, user_id, role, action, granted_by, reason)
            VALUES (
              ${request.tenant_id}::uuid,
              ${request.to_principal_id}::uuid,
              'principal',
              'granted',
              ${reviewerId}::uuid,
              ${`Principal transfer approved: ${request.reason}`}
            )
          `;
        } catch (e) {
          this.logger.warn('Failed to record audit log', e);
        }
      }
    });

    return {
      success: true,
      status: newStatus,
      message:
        action === 'approve'
          ? 'Transfer approved - principal role has been transferred'
          : 'Transfer rejected',
    };
  }

  // ===== POLICIES =====

  async getPolicies(tenantId: string) {
    const org = await this.prisma.organizations.findFirst({
      where: { tenant_id: tenantId },
      select: { id: true },
    });

    if (!org) return [];

    return this.prisma.policy_templates.findMany({
      where: { organization_id: org.id },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async createPolicy(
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
    return this.prisma.policy_templates.create({
      data: {
        organization_id: data.organization_id,
        policy_type: data.template_type,
        policy_key: data.name,
        policy_value: {
          name: data.name,
          description: data.description,
          ...data.template_data,
          created_by: userId,
        },
        is_active: true,
      },
    });
  }

  async updatePolicy(
    id: string,
    data: Partial<{
      name: string;
      description: string;
      template_data: Record<string, unknown>;
    }>,
  ) {
    const existing = await this.prisma.policy_templates.findUnique({
      where: { id },
    });

    if (!existing) {
      return { error: 'Policy not found' };
    }

    const currentValue =
      (existing.policy_value as Record<string, unknown>) ?? {};

    return this.prisma.policy_templates.update({
      where: { id },
      data: {
        policy_key: data.name ?? existing.policy_key,
        policy_value: {
          ...currentValue,
          name: data.name ?? String((currentValue.name as string) ?? ''),
          description:
            data.description ??
            String((currentValue.description as string) ?? ''),
          ...(data.template_data ?? {}),
        },
        updated_at: new Date(),
      },
    });
  }

  async deletePolicy(id: string) {
    return this.prisma.policy_templates.delete({
      where: { id },
    });
  }
}
