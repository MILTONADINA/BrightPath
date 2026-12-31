import { z } from 'zod';
import { backendApi } from '@/lib/api/backendApi';
import { unwrap } from '@/lib/api/auth/web-session-helpers';

const minor = z.string().regex(/^[0-9]+$/);
const offerSchema = z.object({
  school_ref: z.string(),
  trial_days: z.number().int().positive(),
  trial_terms_ref: z.string(),
  price: z.object({
    region: z.enum(['KENYA', 'AFRICA', 'WORLD']),
    currency: z.enum(['KES', 'USD']),
    period: z.enum(['term', 'month']),
    unit_minor: minor,
    minimum_minor: minor,
    price_list_version_id: z.string(),
    region_map_version_id: z.string(),
  }),
});
export type SchoolOffer = z.infer<typeof offerSchema>;

/** The caller's own school offer; the request names no school. */
export async function readSchoolOffer(): Promise<SchoolOffer> {
  const response = await backendApi.get('/practice/school-offer');
  return offerSchema.parse(unwrap<unknown>(response.data));
}

/** KES and USD both have two minor digits; no amount is computed here. */
export function formatMinor(value: string, currency: string): string {
  const padded = value.padStart(3, '0');
  const whole = padded.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${currency} ${whole}.${padded.slice(-2)}`;
}
