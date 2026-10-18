import { ConflictException } from '@nestjs/common';
import { isValidIanaTimezone } from '../common/decorators/is-iana-timezone.decorator';
import { PLATFORM_DEFAULT_CURRENCY } from './currency-default';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';

export type PlatformInvoiceSourceRow = {
  id: string;
  tenant_id: string;
  invoice_number: string;
  amount: unknown;
  total_amount: unknown;
  currency: string | null;
  status: string | null;
  due_date: Date;
  paid_at: Date | null;
};

export type PlatformInvoiceTenant = {
  id: string;
  name: string;
  timezone: string | null;
};

function tenantDay(timezone: string | null, now: Date): string {
  const safe = isValidIanaTimezone(timezone) ? timezone : 'UTC';
  return new Intl.DateTimeFormat('en-CA', { timeZone: safe }).format(now);
}

export function mapPlatformInvoiceRows(
  rows: PlatformInvoiceSourceRow[],
  tenants: PlatformInvoiceTenant[],
  now: Date,
) {
  const tenantById = new Map(tenants.map((tenant) => [tenant.id, tenant]));
  return rows.map((row) => {
    const amountMinor = minorUnitsFromMoney(row.total_amount ?? row.amount);
    if (amountMinor === null) {
      throw new ConflictException(
        'Platform subscription invoice contains malformed money',
      );
    }
    const tenant = tenantById.get(row.tenant_id);
    const storedStatus = (row.status ?? '').toLowerCase();
    const status =
      row.paid_at || storedStatus === 'paid'
        ? 'paid'
        : storedStatus === 'cancelled'
          ? 'cancelled'
          : row.due_date.toISOString().slice(0, 10) <
              tenantDay(tenant?.timezone ?? null, now)
            ? 'overdue'
            : 'pending';
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      tenant_name: tenant?.name ?? '',
      invoice_number: row.invoice_number,
      amount: fixedMoneyFromMinorUnits(amountMinor),
      currency: row.currency ?? PLATFORM_DEFAULT_CURRENCY,
      status,
      due_date: row.due_date,
      ...(row.paid_at ? { paid_date: row.paid_at } : {}),
    };
  });
}
