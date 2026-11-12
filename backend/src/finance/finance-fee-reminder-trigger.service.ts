import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { enabledFeeReminderRuleWhere } from './fee-reminder-rule-status.helper';
import { assertFinanceCohortRelationIntegrity } from './finance-relation-integrity-preflight.helper';
import { assertFeeReminderDispatchPermitted } from './fee-reminder-dispatch-gate.helper';

// Issued-and-owing invoices — the reminder target. Uses the canonical set
// (pending/partial/overdue); the legacy 'sent' was removed by the status backfill
// and 'pending' is the canonical issued state, so the old ['sent',…] filter
// matched ~nothing.
const OPEN_INVOICE_STATUSES = OUTSTANDING_INVOICE_STATUSES;

type TriggerResult = { triggered: number; errors: number; processed: number };

/**
 * FR-013 / FR-025: reminders are disabled by default. `trigger` first asks the
 * reminder control gate; without an approved reminder policy it answers the
 * registered disabled-operation response before any tenant, rule or invoice
 * read, so no reminder log (and no later delivery) is ever created.
 *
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
    assertFeeReminderDispatchPermitted(
      'legacy:POST /finance/fee-reminders/trigger',
    );
    const zero: TriggerResult = { triggered: 0, errors: 0, processed: 0 };
    const t = await this.tenant(userId);
    if (!t) return zero;

    return this.prisma.$transaction(
      (tx) => this.triggerSnapshot(tx, t, ruleId),
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        timeout: 30_000,
      },
    );
  }

  private async triggerSnapshot(
    tx: Prisma.TransactionClient,
    tenantId: string,
    ruleId?: string,
  ): Promise<TriggerResult> {
    const zero: TriggerResult = { triggered: 0, errors: 0, processed: 0 };
    const rules: Array<{ id: string; reminder_type: string | null }> = [];
    let ruleCursor: CreatedAtCursor | null = null;
    for (;;) {
      const page: Array<{ id: string; reminder_type: string | null }> =
        await tx.fee_reminder_rules.findMany({
          // INV-TRUTH-004: every active rule causes side effects, so a full page
          // is not a complete run; exhaust the stable rule set before fan-out.
          where: {
            tenant_id: tenantId,
            ...enabledFeeReminderRuleWhere(),
            ...(ruleId ? { id: ruleId } : {}),
          },
          select: { id: true, reminder_type: true },
          orderBy: { id: 'asc' },
          take: 100,
          ...createdAtCursorArgs(ruleCursor),
        });
      assertMaterializationWithinLimit(
        rules.length,
        page.length,
        'fee-reminder rule set',
      );
      rules.push(...page);
      if (page.length < 100) break;
      ruleCursor = { id: page[page.length - 1].id };
    }
    if (!rules.length) return zero;

    await assertFinanceCohortRelationIntegrity(tx, {
      tenantId,
      context: 'Fee-reminder trigger invoice cohort',
      invoiceFilter: Prisma.sql`
        AND integrity_base_invoice.status IN (${Prisma.join(
          OPEN_INVOICE_STATUSES,
        )})
      `,
    });

    // Cursor-paginate the FULL outstanding-invoice set. A fixed take:500 silently
    // dropped every invoice past 500 from the reminder run (no log written, that
    // family never queued) and under-reported `triggered` — the manual sibling of
    // the dunning-cron / SMS-broadcast delivery drops. Each page stays bounded.
    // Contract honesty (mirrors R16-06 in sendReminder): this bulk path only LOGS
    // reminders — no email/SMS delivery — so it records 'queued', never 'sent'
    // (which would inflate the delivery-rate dashboard with undelivered reminders).
    const PAGE = 500;
    let cursor: string | undefined;
    let logged = 0;
    let attempted = 0;
    for (;;) {
      const invoices = await tx.invoices.findMany({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          status: { in: OPEN_INVOICE_STATUSES },
        },
        select: { id: true, student_id: true },
        orderBy: { id: 'asc' },
        take: PAGE,
        ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      });
      if (!invoices.length) break;
      assertMaterializationWithinLimit(
        rules.length + invoices.length,
        rules.length * invoices.length,
        'fee-reminder dispatch batch',
      );
      const data = rules.flatMap((rule) =>
        invoices.map((inv) => ({
          tenant_id: tenantId,
          rule_id: rule.id,
          invoice_id: inv.id,
          student_id: inv.student_id,
          channel: rule.reminder_type ?? 'email',
          status: 'queued',
          sent_at: null,
        })),
      );
      // INV-CONC-002: two rules on one channel share a queued claim key
      // (fee_reminder_logs_queued_delivery_key). Keep the first row per key so
      // the batch never carries duplicates, and skip keys already queued by a
      // concurrent run instead of failing the whole batch.
      const claimed = new Set<string>();
      const unique = data.filter((row) => {
        const key = `${row.invoice_id}|${row.student_id}|${row.channel}`;
        if (claimed.has(key)) return false;
        claimed.add(key);
        return true;
      });
      const { count } = await tx.fee_reminder_logs.createMany({
        data: unique,
        skipDuplicates: true,
      });
      attempted += unique.length;
      logged += count;
      if (invoices.length < PAGE) break;
      cursor = invoices[invoices.length - 1].id;
    }
    if (attempted === 0) return zero;
    return { triggered: logged, errors: attempted - logged, processed: logged };
  }
}
