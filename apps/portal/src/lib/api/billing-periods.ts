import { API_OPERATIONS as ops } from '@brightpath/shared/api';
import { z } from 'zod';
import { backendApi } from './backendApi';

const path = (operation: { path: string }) => operation.path.replace(/^\/api\/v1/, '');
const PAGE = 100;

const choicePage = z.object({
  items: z.array(z.object({ id: z.string().min(1), name: z.string() })),
  next_cursor: z.string().nullable(),
});
const period = z.object({
  id: z.string().min(1),
  invoice_number: z.string().min(1),
  practice_only: z.boolean(),
  starts_at: z.string(),
  ends_at: z.string(),
  currency: z.enum(['KES', 'USD']),
  amount_minor: z.string().regex(/^[0-9]{1,15}$/),
  learner_count: z.number().int(),
});
const periodPage = z.object({ items: z.array(period), next_after: z.string().nullable() });

export type BillingPeriod = z.infer<typeof period>;

function payload(body: unknown) {
  return body && typeof body === 'object' && 'success' in body && 'data' in body ? body.data : body;
}

export async function listBillingTenants(cursor?: string) {
  const { data } = await backendApi.get(path(ops.PlatformBillingChoicesController_tenants), {
    params: { limit: PAGE, cursor },
  });
  return choicePage.parse(payload(data));
}

export async function listBillingSchools(tenantId: string, cursor?: string) {
  const url = path(ops.PlatformBillingChoicesController_schools).replace('{tenantId}', encodeURIComponent(tenantId));
  const { data } = await backendApi.get(url, { params: { limit: PAGE, cursor } });
  return choicePage.parse(payload(data));
}

export async function listBillingPeriods(tenantId: string, schoolId: string, after?: string) {
  const url = path(ops.PlatformBillingPeriodsController_list)
    .replace('{tenantId}', encodeURIComponent(tenantId))
    .replace('{schoolId}', encodeURIComponent(schoolId));
  const { data } = await backendApi.get(url, { params: { after } });
  return periodPage.parse(payload(data));
}

/** Exact minor units to a decimal string; KES and USD have two places. */
export function minorAmount(currency: string, minor: string): string {
  const digits = minor.padStart(3, '0');
  const whole = digits.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${currency} ${whole}.${digits.slice(-2)}`;
}
