import { Prisma } from '@prisma/client';

type QueryClient = Pick<Prisma.TransactionClient, '$queryRaw'>;

export const EMPTY_FEE_REMINDER_RULE_GENERATION =
  'd41d8cd98f00b204e9800998ecf8427e';

/**
 * Fingerprint the exact mapped values emitted by the reminder-rule page.
 * A NULL `is_active` maps to disabled (FR-013), matching
 * `feeReminderRuleEnabled` in the page mapping.
 */
export async function feeReminderRuleListGeneration(
  tx: QueryClient,
  tenantId: string,
): Promise<string> {
  const rows = await tx.$queryRaw<Array<{ generation: string }>>(Prisma.sql`
    SELECT md5(COALESCE(string_agg(
      jsonb_build_array(
        r.id, r.tenant_id, r.name,
        CASE
          WHEN r.days_before_due IS NOT NULL AND r.days_before_due > 0
            THEN 'before_due'
          WHEN r.days_after_due IS NOT NULL THEN 'after_due'
          ELSE 'on_due'
        END,
        COALESCE(r.days_before_due, r.days_after_due, 0),
        r.template_id,
        CASE
          WHEN r.reminder_type IS NULL THEN '[]'::jsonb
          ELSE jsonb_build_array(r.reminder_type)
        END,
        COALESCE(r.is_active, FALSE),
        r.created_at::text
      )::text,
      E'\n' ORDER BY r.created_at DESC, r.id DESC
    ), '')) AS generation
    FROM fee_reminder_rules r
    WHERE r.tenant_id = ${tenantId}::uuid
  `);
  return rows[0]?.generation ?? EMPTY_FEE_REMINDER_RULE_GENERATION;
}
