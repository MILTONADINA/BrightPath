import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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

  private async findScoped(alertId: string, tenantId: string) {
    const alert = await this.prisma.risk_alerts.findFirst({
      where: { id: alertId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!alert) {
      throw new NotFoundException('Risk alert not found');
    }
  }

  async acknowledge(userId: string, alertId: string) {
    const tenantId = await this.resolveTenant(userId);
    await this.findScoped(alertId, tenantId);
    return this.prisma.risk_alerts.update({
      where: { id: alertId },
      data: {
        is_acknowledged: true,
        acknowledged_by: userId,
        acknowledged_at: new Date(),
        updated_at: new Date(),
      },
    });
  }

  async resolve(userId: string, alertId: string) {
    const tenantId = await this.resolveTenant(userId);
    await this.findScoped(alertId, tenantId);
    const now = new Date();
    return this.prisma.risk_alerts.update({
      where: { id: alertId },
      data: {
        is_resolved: true,
        resolved_at: now,
        is_acknowledged: true,
        acknowledged_by: userId,
        acknowledged_at: now,
        updated_at: now,
      },
    });
  }

  async dismiss(userId: string, alertId: string) {
    const tenantId = await this.resolveTenant(userId);
    await this.findScoped(alertId, tenantId);
    const now = new Date();
    return this.prisma.risk_alerts.update({
      where: { id: alertId },
      data: {
        is_resolved: true,
        resolved_at: now,
        updated_at: now,
      },
    });
  }
}
