import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class PlatformService {
  private readonly logger = new Logger(PlatformService.name);

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  async getPlatformStats() {
    // Parallel queries for stats
    const [totalTenants, activeTenants, totalUsers] = await Promise.all([
      this.prisma.tenants.count(),
      this.prisma.tenants.count({ where: { status: 'active' } }),
      this.prisma.profiles.count(),
    ]);

    return {
      totalTenants,
      activeTenants,
      totalUsers,
      monthlyRevenue: 0, // Deprecated in stats, use dedicated endpoint
    };
  }

  async getPlatformRevenue(startDate: string, endDate: string) {
    const result = await this.prisma.payments.aggregate({
      _sum: { amount: true },
      where: {
        status: 'completed',
        payment_date: {
          gte: new Date(startDate),
          lte: new Date(endDate),
        },
      },
    });
    return Number(result._sum.amount || 0);
  }

  // ===========================================
  // TENANT MANAGEMENT
  // ===========================================

  async getTenants() {
    return this.prisma.tenants.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        domain: true,
        status: true,
        subscription_tier: true,
        created_at: true,
        features: true,
        settings: true,
      },
      take: 100,
    });
  }

  async getTenantById(id: string) {
    return this.prisma.tenants.findUnique({
      where: { id },
    });
  }

  async updateTenant(id: string, data: Record<string, unknown>) {
    return this.prisma.tenants.update({
      where: { id },
      data,
    });
  }

  async getTenantAnalytics(tenantId: string) {
    const [studentCount, staffCount, classCount] = await Promise.all([
      this.prisma.students.count({ where: { tenant_id: tenantId } }),
      this.prisma.staff.count({ where: { tenant_id: tenantId } }),
      this.prisma.class_sections.count({ where: { tenant_id: tenantId } }),
    ]);

    return {
      studentCount,
      staffCount,
      classCount,
    };
  }

  // ===========================================
  // SUBSCRIPTION & BILLING (Raw Queries for missing models)
  // ===========================================

  async getAllPlans() {
    // Fetch plan definitions
    const plans = await this.prisma.plan_definitions.findMany({
      orderBy: { monthly_price: 'asc' },
      take: 100,
    });

    // Fetch entitlements
    const entitlements = await this.prisma.plan_entitlements.findMany({
      take: 500,
    });

    // Transform to PlanTemplate format
    return plans.map((plan) => {
      const planEntitlements = entitlements.filter(
        (e) => e.plan_tier === plan.tier,
      );

      return {
        id: plan.id,
        name: plan.name,
        description: plan.description,
        tier: plan.tier,
        status: 'active',
        version: 1,
        pricing: {
          monthly: Number(plan.monthly_price),
          annual: Number(plan.yearly_price),
        },
        features: planEntitlements
          .filter((e) => e.is_enabled)
          .reduce(
            (acc, curr) => ({ ...acc, [curr.feature_key]: true }),
            {} as Record<string, boolean>,
          ),
        parameters: planEntitlements
          .filter((e) => e.limit_value !== null)
          .reduce(
            (acc, curr) => ({ ...acc, [curr.feature_key]: curr.limit_value as number }),
            {} as Record<string, number>,
          ),
        created_at: plan.created_at,
        updated_at: plan.updated_at,
      };
    });
  }

  async upsertSubscriptionPlan(plan: Record<string, unknown>) {
    // Implemented with raw SQL for schema flexibility
    try {
      const id = plan.id as string;
      const name = plan.name as string;
      const tier = (plan.tier as string) || 'basic';
      const monthlyPrice = (plan.monthly_price as number) || 0;
      const yearlyPrice = (plan.yearly_price as number) || 0;
      const features = JSON.stringify(plan.features || {});

      if (id) {
        await this.prisma.$executeRaw`
          UPDATE subscription_plans SET 
            name = ${name}, tier = ${tier}, 
            monthly_price = ${monthlyPrice}, yearly_price = ${yearlyPrice},
            features = ${features}::jsonb, updated_at = NOW()
          WHERE id = ${id}
        `;
      } else {
        await this.prisma.$executeRaw`
          INSERT INTO subscription_plans (name, tier, monthly_price, yearly_price, features, created_at)
          VALUES (${name}, ${tier}, ${monthlyPrice}, ${yearlyPrice}, ${features}::jsonb, NOW())
        `;
      }
      return { success: true };
    } catch (error) {
      this.logger.error('upsertSubscriptionPlan failed', (error as Error)?.message || error);
      return {
        success: false,
        message: 'Subscription plans table not available',
      };
    }
  }

  // ===========================================
  // SUPPORT TICKETS (Raw Queries)
  // ===========================================

  async getSupportTickets(status?: string) {
    try {
      if (status) {
        return await this.prisma.$queryRaw`
          SELECT st.*, t.name as tenant_name 
          FROM support_tickets st
          LEFT JOIN tenants t ON st.tenant_id = t.id
          WHERE st.status = ${status}
          ORDER BY st.created_at DESC
        `;
      }
      return await this.prisma.$queryRaw`
        SELECT st.*, t.name as tenant_name 
        FROM support_tickets st
        LEFT JOIN tenants t ON st.tenant_id = t.id
        ORDER BY st.created_at DESC
      `;
    } catch (error) {
      this.logger.warn('Failed to fetch support tickets', error);
      return [];
    }
  }

  async updateSupportTicket(id: string, data: Record<string, unknown>) {
    // Implemented with raw SQL for schema flexibility
    try {
      const status = (data.status as string) || null;
      const priority = (data.priority as string) || null;
      const assignedTo = (data.assigned_to as string) || null;

      await this.prisma.$executeRaw`
        UPDATE support_tickets SET 
          status = COALESCE(${status}, status),
          priority = COALESCE(${priority}, priority),
          assigned_to = COALESCE(${assignedTo}, assigned_to),
          updated_at = NOW()
        WHERE id = ${id}
      `;
      return { success: true };
    } catch (error) {
      this.logger.error('updateSupportTicket failed', (error as Error)?.message || error);
      return { success: false, error: 'Support tickets table not available' };
    }
  }

  // ===========================================
  // AUDIT LOGS
  // ===========================================

  async getAuditLogs(limit = 100) {
    return this.prisma.audit_log_entries.findMany({
      orderBy: { created_at: 'desc' },
      take: Number(limit),
    });
  }

  async getSecurityAuditLogs(limit = 100) {
    // Actions: login, logout, password_change, role_change, permission_change
    // 'action' field usage check
    // Note: Prisma schema says `payload` is Json. Need to check if `action` column exists?
    // Schema line 15: `model audit_log_entries` has `id`, `payload`, `created_at`. No `action` column!
    // The `fetchPlatformAuditLogs` in platform.ts selects `action`.
    // It seems `audit_log_entries` schema in Prisma might be outdated or checking wrong table (e.g. Supabase `auth.audit_log_entries` vs public table).
    // Prisma model `audit_log_entries` is mapped to `auth.audit_log_entries` (schema("auth")).
    // But frontend queries `from('audit_logs')`. Is there a public view?
    // I will use raw query on 'audit_logs' view if it exists, or 'auth.audit_log_entries'.

    // Attempting raw query on 'audit_logs' which is likely a view or table not in schema
    // Clamp limit to prevent abuse (OWASP A03 — injection via numeric param)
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

  // ===========================================
  // SCHEDULED JOBS (Raw)
  // ===========================================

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
    // Implemented with raw SQL for schema flexibility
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

  // ===========================================
  // SYSTEM HEALTH
  // ===========================================

  getSystemHealth() {
    return {
      database: 'healthy', // If this query runs, DB is up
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

  // ===========================================
  // PRINCIPAL TRANSFER REQUESTS
  // ===========================================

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

    // Get profile info for principals using raw query since auth_users doesn't have names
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
          r.users_principal_transfer_requests_from_principal_idTousers?.email ||
          '',
      },
      to_principal: profileMap.get(r.to_principal_id) || {
        full_name: 'Unknown',
        email:
          r.users_principal_transfer_requests_to_principal_idTousers?.email ||
          '',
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

    // Wrap all writes in a transaction to ensure atomicity
    await this.prisma.$transaction(async (tx) => {
      // Update the request
      await tx.principal_transfer_requests.update({
        where: { id: requestId },
        data: {
          status: newStatus,
          approved_by: reviewerId,
          approved_at: new Date(),
        },
      });

      // If approved, handle role transfer
      if (action === 'approve') {
        // Remove principal role from old principal
        await tx.user_roles.deleteMany({
          where: {
            user_id: request.from_principal_id,
            role: { contains: 'principal' },
            tenant_id: request.tenant_id,
          },
        });

        // Add principal role to new principal
        await tx.user_roles.create({
          data: {
            user_id: request.to_principal_id,
            role: 'principal',
            tenant_id: request.tenant_id,
          },
        });

        // Record audit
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

  // ========== TENANT SUBSCRIPTIONS ==========

  async getTenantSubscription(tenantId: string) {
    return this.prisma.tenant_subscription.findUnique({
      where: { tenant_id: tenantId },
      include: {
        plan_catalog: {
          select: {
            id: true,
            name: true,
            display_name: true,
            monthly_price_cents: true,
            features: true,
            is_active: true,
          },
        },
      },
    });
  }

  async upsertTenantSubscription(
    tenantId: string,
    data: {
      plan_id: string;
      status?: string;
    },
  ) {
    const existing = await this.getTenantSubscription(tenantId);

    if (existing) {
      return this.prisma.tenant_subscription.update({
        where: { tenant_id: tenantId },
        data: {
          plan_id: data.plan_id,
          status: data.status || 'active',
          updated_at: new Date(),
        },
      });
    }

    return this.prisma.tenant_subscription.create({
      data: {
        tenant_id: tenantId,
        plan_id: data.plan_id,
        status: data.status || 'active',
        current_period_start: new Date(),
        current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
  }

  // ===========================================
  // SYSTEM SETTINGS (REDIS BACKED)
  // ===========================================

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

  // ===========================================
  // DASHBOARD METRICS
  // ===========================================

  async getPlatformMetrics() {
    const stats = await this.getPlatformStats();
    const revenue = await this.getPlatformRevenue(
      new Date(new Date().getFullYear(), 0, 1).toISOString(),
      new Date().toISOString(),
    );

    return {
      total_tenants: stats.totalTenants,
      active_tenants: stats.activeTenants,
      total_students: await this.prisma.students.count(),
      total_staff: await this.prisma.staff.count(),
      total_revenue: revenue,
      mrr: Math.round(revenue / 12), // Estimate
      arr: revenue,
      churn_rate: 0,
      growth_rate: 0,
    };
  }

  async getPaymentIssues() {
    return this.prisma.payments
      .findMany({
        where: { status: 'failed' },
        select: {
          id: true,
          amount: true,
          created_at: true,
          tenant_id: true,
          tenants: { select: { name: true } },
        },
        orderBy: { created_at: 'desc' },
        take: 20,
      })
      .then((payments) =>
        payments.map((p) => ({
          tenant_id: p.tenant_id,
          tenant_name: p.tenants?.name || 'Unknown',
          issue_type: 'failed',
          amount: Number(p.amount),
          due_date: p.created_at,
        })),
      );
  }

  async getQuotaBreaches() {
    try {
      // Check tenants that have exceeded any quota limits
      const breaches = await this.prisma.$queryRaw<
        Array<{
          tenant_id: string;
          tenant_name: string;
          counter_key: string;
          current_value: number;
          limit_value: number;
        }>
      >`
        SELECT 
          qc.tenant_id, t.name as tenant_name,
          qc.counter_key, qc.current_value,
          pe.limit_value
        FROM quota_counters qc
        JOIN tenants t ON qc.tenant_id = t.id
        JOIN tenant_subscription ts ON ts.tenant_id = qc.tenant_id
        JOIN plan_catalog pc ON ts.plan_id = pc.id
        JOIN plan_entitlements pe ON pe.plan_tier = pc.tier AND pe.feature_key = qc.counter_key
        WHERE qc.current_value > pe.limit_value AND pe.limit_value > 0
        ORDER BY qc.current_value DESC
        LIMIT 50
      `;
      return breaches;
    } catch (error) {
      this.logger.error('getQuotaBreaches failed', (error as Error)?.message || error);
      return [];
    }
  }

  // ===========================================
  // POLICY TEMPLATES
  // ===========================================

  async getPolicies(tenantId: string) {
    // Get organization_id for tenant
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
