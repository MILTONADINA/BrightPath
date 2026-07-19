import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionStatus } from './subscription.service';
import { OrganizationDunningService } from '../organization/organization-dunning.service';
import { resolveDunningStep, DunningLevel } from './dunning-ladder';

/**
 * Dependencies the per-tenant dunning step needs. Extracted from
 * SubscriptionLifecycleService so the lifecycle service stays under its
 * 200-line budget while the per-tenant body remains fully testable.
 */
export interface DunningTenantDeps {
  prisma: PrismaService;
  dunningSettings: OrganizationDunningService;
  logger: Logger;
  sendDunningNotification: (
    tenantId: string,
    daysPastDue: number,
    level: DunningLevel,
    cfg: { emailEnabled: boolean; smsEnabled: boolean; inAppEnabled: boolean },
    title: string,
    message: string,
  ) => Promise<void>;
}

/**
 * Run one past-due tenant's dunning step: suspend on the ladder's suspend tier,
 * otherwise emit the tiered reminder. Throws on a transient DB fault; the caller
 * wraps this per-tenant so one tenant's error never aborts the whole sweep.
 */
export async function processDunningForTenant(
  deps: DunningTenantDeps,
  sub: { tenant_id: string; current_period_end: Date | null },
  now: Date,
): Promise<void> {
  if (!sub.current_period_end) return;
  // Per-tenant config (platform defaults if unconfigured; never throws).
  const cfg = await deps.dunningSettings.getSettingsForCron(sub.tenant_id);
  if (!cfg.enabled) return;
  const daysPastDue = Math.floor(
    (now.getTime() - sub.current_period_end.getTime()) / (1000 * 60 * 60 * 24),
  );
  // Ladder (incl. second-reminder tier) resolved in one pure place.
  const step = resolveDunningStep(daysPastDue, cfg);
  if (!step) return;
  if (step.kind === 'suspend') {
    await deps.prisma.tenant_subscription.update({
      where: { tenant_id: sub.tenant_id },
      data: { status: SubscriptionStatus.SUSPENDED, updated_at: now },
    });
    deps.logger.warn(
      `SUSPENDED tenant ${sub.tenant_id} — ${daysPastDue} days past due`,
    );
    return;
  }
  deps.logger.log(
    `DUNNING ${step.level}: tenant ${sub.tenant_id} — ${daysPastDue} days past due`,
  );
  await deps.sendDunningNotification(
    sub.tenant_id,
    daysPastDue,
    step.level,
    cfg,
    step.title,
    step.message,
  );
}
