import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AnalyticsAccessContext } from './analytics-access-scope.helper';

export interface AlertItem {
  id: string;
  type: 'warning' | 'error' | 'info';
  title: string;
  message: string;
  priority: 'low' | 'medium' | 'high';
  created_at: string;
  dismissed: boolean;
}

export interface PolicyTemplateItem {
  id: string;
  name: string;
  description?: string;
  category: string;
  content: Record<string, unknown>;
  is_default: boolean;
}

/** Map a risk-alert severity onto the dashboard AlertItem type/priority pair. */
export function severityToAlert(severity: string): {
  type: AlertItem['type'];
  priority: AlertItem['priority'];
} {
  if (severity === 'critical' || severity === 'high')
    return { type: 'error', priority: 'high' };
  if (severity === 'medium') return { type: 'warning', priority: 'medium' };
  return { type: 'info', priority: 'low' };
}

/**
 * Simple tenant/organization-scoped list reads for the dashboard: the recent
 * risk-alert feed and configured policy templates. An absent tenant/org yields
 * an honest empty list.
 */
@Injectable()
export class AnalyticsListsService {
  constructor(private readonly prisma: PrismaService) {}

  async recentAlerts(
    userId: string,
    limit = 10,
    context?: AnalyticsAccessContext,
  ): Promise<AlertItem[]> {
    const profile = context
      ? null
      : await this.prisma.profiles.findUnique({
          where: { id: userId },
          select: { tenant_id: true },
        });
    const tenantId = context?.tenantId ?? profile?.tenant_id;
    if (!tenantId) return [];
    const rows = await this.prisma.risk_alerts.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: Math.min(Math.max(1, limit), 100),
      select: {
        id: true,
        student_id: true,
        severity: true,
        title: true,
        description: true,
        is_resolved: true,
        created_at: true,
      },
    });
    const allowedStudentIds =
      !context || context.organizationScope.tenantWide
        ? null
        : new Set(
            (
              await this.prisma.students.findMany({
                where: {
                  tenant_id: tenantId,
                  id: { in: rows.map((row) => row.student_id) },
                  organization_id: {
                    in: context?.organizationScope.organizationIds ?? [],
                  },
                },
                select: { id: true },
                take: rows.length,
              })
            ).map((student) => student.id),
          );
    return rows
      .filter(
        (row) =>
          allowedStudentIds === null || allowedStudentIds.has(row.student_id),
      )
      .map((r) => {
        const { type, priority } = severityToAlert(r.severity);
        return {
          id: r.id,
          type,
          title: r.title,
          message: r.description ?? '',
          priority,
          created_at: (r.created_at ?? new Date()).toISOString(),
          dismissed: r.is_resolved ?? false,
        };
      });
  }

  async policyTemplates(
    userId: string,
    category?: string,
    context?: AnalyticsAccessContext,
  ): Promise<PolicyTemplateItem[]> {
    const profile = context
      ? null
      : await this.prisma.profiles.findUnique({
          where: { id: userId },
          select: { organization_id: true, school_id: true, tenant_id: true },
        });
    const profileOrgId = profile?.organization_id ?? profile?.school_id ?? null;
    const profileTenantId = profile?.tenant_id ?? null;
    if (!context && (!profileOrgId || !profileTenantId)) return [];
    if (
      context &&
      !context.organizationScope.tenantWide &&
      context.organizationScope.organizationIds.length === 0
    ) {
      return [];
    }
    const rows = await this.prisma.policy_templates.findMany({
      where: {
        organizations: {
          is: { tenant_id: context?.tenantId ?? profileTenantId! },
        },
        ...(context
          ? context.organizationScope.tenantWide
            ? {}
            : {
                organization_id: {
                  in: context.organizationScope.organizationIds,
                },
              }
          : { organization_id: profileOrgId as string }),
        ...(category ? { policy_type: category } : {}),
      },
      orderBy: { created_at: 'desc' },
      take: 1000,
    });
    return rows.map((r) => ({
      id: r.id,
      name: r.policy_key,
      category: r.policy_type,
      content: (r.policy_value as Record<string, unknown> | null) ?? {},
      is_default: r.is_active ?? false,
    }));
  }
}
