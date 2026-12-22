import { Prisma } from '@prisma/client';
import type { TrialAccount } from './trial-lifecycle-state.helper';
import { TRIAL_DAY_MS } from './trial-lifecycle-state.helper';
import type { TrialSql } from './trial-lifecycle.port';

export interface TrialReminder {
  kind: string;
  point: number;
  due_at: Date;
}
export async function trialReminders(
  db: TrialSql,
  account: TrialAccount,
  now: Date,
): Promise<TrialReminder[]> {
  const periods = [
    {
      kind: 'trial',
      end: account.endsAt,
      points: account.policy.trialReminderDays,
      direction: -1,
    },
  ];
  if (
    account.paidEndsAt &&
    ['active', 'past_due'].includes(account.subscriptionStatus ?? '')
  )
    periods.push({
      kind: 'renewal',
      end: account.paidEndsAt,
      points: account.policy.renewalReminderDays,
      direction: 1,
    });
  for (const period of periods) {
    for (const point of period.points) {
      const due = new Date(
        period.end.getTime() + period.direction * point * TRIAL_DAY_MS,
      );
      if (due <= now && (period.kind !== 'trial' || !account.paidEndsAt)) {
        await db.query(Prisma.sql`INSERT INTO public.school_trial_reminders (tenant_id, school_id, kind, period_end, point, due_at, channel)
          VALUES (${account.tenantId}::uuid, ${account.schoolId}::uuid, ${period.kind}, ${period.end}, ${point}, ${due}, 'in_app') ON CONFLICT DO NOTHING`);
      }
    }
  }
  return db.query<TrialReminder>(Prisma.sql`SELECT kind, point, due_at FROM public.school_trial_reminders
    WHERE tenant_id = ${account.tenantId}::uuid AND school_id = ${account.schoolId}::uuid ORDER BY due_at DESC LIMIT 100`);
}
