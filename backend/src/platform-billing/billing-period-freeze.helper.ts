import type { BillingSql } from './billing-database';
import type { InvoiceNumberPort } from './billing-period.ports';
import type { BillingPeriod, SchoolBillingScope } from './billing-period.types';
import { refuse } from './billing-period.types';
import { instant } from './billing-period-policy.helper';
import { BillingPeriodStore } from './billing-period.store';
import {
  priceTerm,
  storePeriod,
  type PricingPorts,
} from './billing-term-price.helper';

export interface FreezePorts extends PricingPorts {
  numbers: InvoiceNumberPort;
}
/** One transaction: returns the period already frozen for this start, or freezes it. */
export async function freezePeriod(
  sql: BillingSql,
  scope: SchoolBillingScope,
  ports: FreezePorts,
  expectedStart: string,
): Promise<BillingPeriod> {
  const store = new BillingPeriodStore(sql, scope);
  const now = await store.lock();
  const periods = await store.periods();
  const existing = periods.find((p) => p.snapshot.startsAt === expectedStart);
  if (existing) return existing;
  const previous = periods.at(-1);
  if (expectedStart !== (previous?.snapshot.endsAt ?? scope.firstStartsAt))
    refuse('BILLING_PERIOD_NOT_NEXT');
  if (instant(expectedStart) > now) refuse('BILLING_PERIOD_NOT_DUE');
  if (
    previous &&
    !(await store.events()).some(
      (e) => e.period_id === previous.id && e.kind === 'renewal_linked',
    )
  )
    refuse('BILLING_PREVIOUS_RENEWAL_PENDING');
  const figures = await priceTerm(
    sql,
    scope,
    ports,
    expectedStart,
    now,
    periods[0]?.snapshot.startsAt ?? scope.firstStartsAt,
  );
  const allocated = await sql.query<{ id: string }>(
    'SELECT gen_random_uuid() AS id',
  );
  return storePeriod(sql, scope, ports.numbers, allocated.rows[0].id, figures);
}
