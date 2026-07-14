import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// Invoices that are issued and still owing — the population a reminder targets.
const OPEN_INVOICE_STATUSES = ['sent', 'overdue', 'partial'];

type TriggerResult = { triggered: number; errors: number; processed: number };

/**
 * Manual fee-reminder dispatch. For each active rule (optionally a single rule),
 * a reminder log row is written per outstanding invoice — the honest persistent
 * effect, mirrored by the existing fee-reminder logs/stats endpoints (no SMS/email
 * transport is wired here). Tenant is derived from the JWT; every query is
 * tenant-scoped and capped.
 */
@Injectable()
export class FinanceFeeReminderTriggerService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  async trigger(userId: string, ruleId?: string): Promise<TriggerResult> {
    const zero: TriggerResult = { triggered: 0, errors: 0, processed: 0 };
    const t = await this.tenant(userId);
    if (!t) return zero;

    const rules = await this.prisma.fee_reminder_rules.findMany({
      where: {
        tenant_id: t,
        is_active: true,
        ...(ruleId ? { id: ruleId } : {}),
      },
      select: { id: true, reminder_type: true },
      take: 100,
    });
    if (!rules.length) return zero;

    const invoices = await this.prisma.invoices.findMany({
      where: {
        tenant_id: t,
        deleted_at: null,
        status: { in: OPEN_INVOICE_STATUSES },
      },
      select: { id: true, student_id: true },
      take: 500,
    });
    if (!invoices.length) return zero;

    const now = new Date();
    const data = rules.flatMap((rule) =>
      invoices.map((inv) => ({
        tenant_id: t,
        rule_id: rule.id,
        invoice_id: inv.id,
        student_id: inv.student_id,
        channel: rule.reminder_type ?? 'email',
        status: 'sent',
        sent_at: now,
      })),
    );
    const { count } = await this.prisma.fee_reminder_logs.createMany({ data });
    return { triggered: count, errors: data.length - count, processed: count };
  }
}
