// Direct-SQL period rows for the replayed-chain runners.
import {
  PERIOD_COLUMNS,
  periodValues,
  placeholders,
  snapshotFromRow,
} from './billing-columns.helper';
import type { PeriodSnapshot } from './billing-period.types';

interface Db {
  query(
    text: string,
    values?: unknown[],
  ): Promise<{ rows: Record<string, unknown>[] }>;
}

export const insertPeriod = (
  db: Db,
  ids: { tenantId: string; schoolId: string; subscriptionId: string },
  snapshot: PeriodSnapshot,
) =>
  db.query(
    `INSERT INTO public.platform_billing_periods
     (id, tenant_id, school_id, subscription_id, starts_at, ends_at, ${PERIOD_COLUMNS.join(', ')})
     VALUES (gen_random_uuid(), ${placeholders(1, 5 + PERIOD_COLUMNS.length)})`,
    [
      ids.tenantId,
      ids.schoolId,
      ids.subscriptionId,
      snapshot.startsAt,
      snapshot.endsAt,
      ...periodValues(snapshot),
    ],
  );

export const periodRows = async (db: Db, tenantId: string) =>
  (
    await db.query(
      'SELECT * FROM public.platform_billing_periods WHERE tenant_id=$1 ORDER BY starts_at',
      [tenantId],
    )
  ).rows.map((row) => ({
    id: String(row.id),
    snapshot: snapshotFromRow(row),
  }));
