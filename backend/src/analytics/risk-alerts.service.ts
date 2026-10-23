import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { toRiskAlertItem } from './analytics-risk.util';
import {
  type AnalyticsAccessContext,
  assertAnalyticsStudentAccess,
} from './analytics-access-scope.helper';

/**
 * Predictive-analytics risk alerts (risk_alerts). The Prisma model uses
 * is_acknowledged / is_resolved boolean flags (no status / dismiss columns),
 * so acknowledge sets is_acknowledged, and both resolve and dismiss mark
 * is_resolved (dismiss = resolved without a dedicated column). Tenant is
 * resolved from the caller; the action records acknowledged_by/_at.
 */
@Injectable()
export class RiskAlertsService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }
    return profile.tenant_id;
  }

  private async findScoped(
    alertId: string,
    tenantId: string,
    context?: AnalyticsAccessContext,
  ) {
    const alert = await this.prisma.risk_alerts.findFirst({
      where: { id: alertId, tenant_id: tenantId },
      select: { id: true, student_id: true },
    });
    if (!alert) {
      throw new NotFoundException('Risk alert not found');
    }
    if (context) {
      await assertAnalyticsStudentAccess(
        this.prisma,
        context,
        alert.student_id,
      );
    }
    return alert;
  }

  private async mutate(
    userId: string,
    alertId: string,
    data: Record<string, unknown>,
    context?: AnalyticsAccessContext,
  ) {
    const tenantId = context?.tenantId ?? (await this.resolveTenant(userId));
    const alert = await this.findScoped(alertId, tenantId, context);
    const result = await this.prisma.risk_alerts.updateMany({
      where: {
        id: alert.id,
        tenant_id: tenantId,
        student_id: alert.student_id,
      },
      data,
    });
    if (result.count !== 1) {
      throw new NotFoundException('Risk alert not found');
    }
    const updated = await this.prisma.risk_alerts.findFirst({
      where: {
        id: alert.id,
        tenant_id: tenantId,
        student_id: alert.student_id,
      },
    });
    if (!updated) throw new NotFoundException('Risk alert not found');
    return toRiskAlertItem(updated);
  }

  acknowledge(
    userId: string,
    alertId: string,
    context?: AnalyticsAccessContext,
  ) {
    return this.mutate(
      userId,
      alertId,
      {
        is_acknowledged: true,
        acknowledged_by: userId,
        acknowledged_at: new Date(),
        updated_at: new Date(),
      },
      context,
    );
  }

  resolve(userId: string, alertId: string, context?: AnalyticsAccessContext) {
    const now = new Date();
    return this.mutate(
      userId,
      alertId,
      {
        is_resolved: true,
        resolved_at: now,
        is_acknowledged: true,
        acknowledged_by: userId,
        acknowledged_at: now,
        updated_at: now,
      },
      context,
    );
  }

  dismiss(userId: string, alertId: string, context?: AnalyticsAccessContext) {
    const now = new Date();
    return this.mutate(
      userId,
      alertId,
      {
        is_resolved: true,
        resolved_at: now,
        updated_at: now,
      },
      context,
    );
  }
}
