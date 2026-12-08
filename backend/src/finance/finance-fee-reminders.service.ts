import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateFeeReminderRuleDto,
  UpdateFeeReminderRuleDto,
} from './dto/fee-reminder-rule.dto';
import {
  emptyFeeReminderRulesPage,
  listFeeReminderRulesPage,
  type FeeReminderRulesPageRequest,
} from './fee-reminder-rules-page.helper';
import {
  feeReminderLogsBounded,
  feeReminderLogsPage,
} from './fee-reminder-logs-page.helper';
import type { FeeReminderLogsQueryDto } from './dto/fee-reminder-logs-query.dto';
import { feeReminderRuleEnabled } from './fee-reminder-rule-status.helper';
import { financeForbidden } from './finance-refusal';

type RuleRow = {
  id: string;
  tenant_id: string;
  name: string;
  days_before_due: number | null;
  days_after_due: number | null;
  reminder_type: string | null;
  template_id: string | null;
  is_active: boolean | null;
  created_at: Date | null;
};

const days = (trigger: string, offset: number) =>
  trigger === 'after_due'
    ? { days_before_due: null, days_after_due: offset }
    : {
        days_before_due: trigger === 'on_due' ? 0 : offset,
        days_after_due: null,
      };

/** Tenant-scoped fee reminder rule CRUD, logs, and stats. */
@Injectable()
export class FinanceFeeRemindersService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private ruleDto(r: RuleRow) {
    return {
      id: r.id,
      tenant_id: r.tenant_id,
      name: r.name,
      trigger_type:
        r.days_before_due != null && r.days_before_due > 0
          ? 'before_due'
          : r.days_after_due != null
            ? 'after_due'
            : 'on_due',
      days_offset: r.days_before_due ?? r.days_after_due ?? 0,
      message_template_id: r.template_id ?? undefined,
      channels: r.reminder_type ? [r.reminder_type] : [],
      is_enabled: feeReminderRuleEnabled(r.is_active),
      created_at: r.created_at,
    };
  }

  async listRules(userId: string, page: FeeReminderRulesPageRequest = {}) {
    const t = await this.tenant(userId);
    const limit = Math.min(Math.max(page.limit ?? 100, 1), 100);
    if (!t) return emptyFeeReminderRulesPage(limit);
    const result = await listFeeReminderRulesPage(this.prisma, t, page);
    return {
      ...result,
      data: result.data.map((r) => this.ruleDto(r as RuleRow)),
    };
  }

  async createRule(userId: string, dto: CreateFeeReminderRuleDto) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    const row = await this.prisma.fee_reminder_rules.create({
      data: {
        tenant_id: t,
        name: dto.name,
        ...days(dto.trigger_type, dto.days_offset),
        reminder_type: dto.channels?.[0] ?? 'email',
        template_id: dto.message_template_id ?? null,
        is_active: dto.is_enabled ?? false,
      },
    });
    return this.ruleDto(row);
  }

  async updateRule(userId: string, id: string, dto: UpdateFeeReminderRuleDto) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    const data: Record<string, unknown> = { updated_at: new Date() };
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.trigger_type !== undefined)
      Object.assign(data, days(dto.trigger_type, dto.days_offset ?? 0));
    if (dto.channels != null) data.reminder_type = dto.channels[0] ?? 'email';
    if (dto.message_template_id !== undefined)
      data.template_id = dto.message_template_id;
    if (dto.is_enabled !== undefined) data.is_active = dto.is_enabled;
    const { count } = await this.prisma.fee_reminder_rules.updateMany({
      where: { id, tenant_id: t },
      data,
    });
    if (count === 0) throw new NotFoundException('Rule not found');
    const row = await this.prisma.fee_reminder_rules.findFirst({
      where: { id, tenant_id: t },
    });
    return this.ruleDto(row as RuleRow);
  }

  async toggleRule(userId: string, id: string, enabled: boolean) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    const { count } = await this.prisma.fee_reminder_rules.updateMany({
      where: { id, tenant_id: t },
      data: { is_active: enabled, updated_at: new Date() },
    });
    if (count === 0) throw new NotFoundException('Rule not found');
    return { success: true };
  }

  async removeRule(userId: string, id: string) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    const { count } = await this.prisma.fee_reminder_rules.deleteMany({
      where: { id, tenant_id: t },
    });
    if (count === 0) throw new NotFoundException('Rule not found');
    return { success: true };
  }

  /** One cursor page of logs (INV-TRUTH-022); HTTP callers use this. */
  async logsPage(userId: string, query: FeeReminderLogsQueryDto) {
    return feeReminderLogsPage(this.prisma, await this.tenant(userId), query);
  }

  /** Bounded array of the newest logs; HTTP callers use logsPage. */
  async listLogs(userId: string, ruleId?: string, limit = 100) {
    const t = await this.tenant(userId);
    if (!t) return [];
    return feeReminderLogsBounded(this.prisma, t, ruleId, limit);
  }

  async stats(userId: string) {
    const t = await this.tenant(userId);
    const empty = {
      total_sent: 0,
      total_delivered: 0,
      total_failed: 0,
      delivery_rate: 0,
    };
    if (!t) return empty;
    const groups = await this.prisma.fee_reminder_logs.groupBy({
      by: ['status'],
      where: { tenant_id: t },
      _count: { _all: true },
    });
    let delivered = 0;
    let failed = 0;
    let sent = 0;
    for (const g of groups) {
      const c = g._count._all;
      // The backend has no separate delivery-confirmation webhook: a 'sent' row
      // IS a delivered reminder (no 'delivered' value is ever written). Counting
      // only 'delivered' made delivery_rate permanently 0%.
      if (g.status === 'sent' || g.status === 'delivered') {
        delivered += c;
        sent += c;
      }
      if (g.status === 'failed') failed += c;
    }
    return {
      total_sent: sent,
      total_delivered: delivered,
      total_failed: failed,
      // Of the reminders that reached a terminal outcome (sent or failed), the
      // fraction delivered — queued rows aren't counted as attempts yet.
      delivery_rate:
        sent + failed
          ? Math.round((delivered / (sent + failed)) * 10000) / 100 // justified: dimensionless delivery percentage over message counts.
          : 0,
    };
  }
}
