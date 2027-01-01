/** The draft form's values, taken from the newest version the list returned. */
import { REGIONS, type Kind, type PriceVersion } from './price-list-api';

export type Fields = Record<string, string>;

export function newestPayload(items: PriceVersion[]): Record<string, unknown> | null {
  const sorted = [...items].sort((a, b) => Date.parse(b.effective_at) - Date.parse(a.effective_at));
  return (sorted.find((item) => item.state === 'approved') ?? sorted[0])?.payload ?? null;
}

const text = (value: unknown) => (typeof value === 'string' || typeof value === 'number' ? String(value) : '');
const record = (value: unknown) => (value ?? {}) as Record<string, unknown>;

export function initialFields(kind: Kind, payload: Record<string, unknown> | null): Fields {
  if (kind === 'trial_terms') {
    return { length_days: text(payload?.length_days), sms_allowance: text(payload?.sms_allowance) };
  }
  if (kind === 'region_map') {
    return { countries: Object.entries(payload ?? {}).map(([code, region]) => `${code}=${String(region)}`).join('\n') };
  }
  return Object.fromEntries(REGIONS.flatMap((region) => {
    const row = record(payload?.[region]);
    const values = {
      currency: text(row.currency) || (region === 'KENYA' ? 'KES' : 'USD'),
      period: text(row.period) || 'term',
      unit_minor: text(row.unit_minor),
      minimum_minor: text(row.minimum_minor),
    };
    return Object.entries(values).map(([name, value]) => [`${region}.${name}`, value]);
  }));
}

/** The payload property and value the draft route expects for this kind. */
export function draftPayload(kind: Kind, fields: Fields): Record<string, unknown> {
  if (kind === 'trial_terms') {
    return { terms: { length_days: Number(fields.length_days), sms_allowance: Number(fields.sms_allowance) } };
  }
  if (kind === 'region_map') {
    const lines = fields.countries.split('\n').map((line) => line.trim()).filter(Boolean);
    return { countries: Object.fromEntries(lines.map((line) => {
      const [code, region] = line.split('=').map((part) => part.trim().toUpperCase());
      return [code, region ?? ''];
    })) };
  }
  return { prices: Object.fromEntries(REGIONS.map((region) => [region, {
    currency: fields[`${region}.currency`],
    period: fields[`${region}.period`],
    unit_minor: fields[`${region}.unit_minor`],
    minimum_minor: fields[`${region}.minimum_minor`],
    prepaid: true,
    all_modules: true,
    setup_fee_minor: '0',
    sms_pricing: 'at_cost',
  }])) };
}
