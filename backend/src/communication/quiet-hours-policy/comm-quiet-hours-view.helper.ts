import type { comm_quiet_hours_policies } from '@prisma/client';
import { findSignedQuietHoursPolicy } from '../cross-cutting/comm-quiet-hours.helper';
import type { CommQuietHoursPolicyResponseDto } from './dto/comm-quiet-hours-policy.dto';

/**
 * Signed rows as the API shows them. `in_force` is answered by the reader the
 * worker itself uses, so the screen and the send path cannot disagree.
 */
export async function quietHoursPolicyViews(
  db: Parameters<typeof findSignedQuietHoursPolicy>[0],
  rows: comm_quiet_hours_policies[],
  now: Date,
): Promise<CommQuietHoursPolicyResponseDto[]> {
  const current = new Map<string, number | null>();
  for (const row of rows) {
    if (current.has(row.channel)) continue;
    const policy = await findSignedQuietHoursPolicy(
      db,
      row.tenant_id,
      row.organization_id,
      row.channel,
      now,
    );
    current.set(row.channel, policy?.version ?? null);
  }
  return rows.map((row) => ({
    ...row,
    in_force: current.get(row.channel) === row.version,
  }));
}
