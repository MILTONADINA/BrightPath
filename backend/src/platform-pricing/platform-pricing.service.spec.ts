import { Pool } from 'pg';
import { ErrorCode } from '../common/errors/error-codes';
import { PlatformPricingService } from './platform-pricing.service';
import { PostgresPricingAdapter } from './postgres-pricing.adapter';
import type {
  PricingAuthorityPort,
  PricingSqlPort,
} from './platform-pricing.port';
import type { PricingQuote, PublicPrices } from './platform-pricing.types';

const now = new Date('2027-01-01T00:00:00Z');
const scope = {
  tenantId: 'tenant-1',
  schoolId: 'school-1',
  country: 'KE',
  activeStudents: '76',
  periodStartsAt: now,
  periodEndsAt: new Date('2027-05-01T00:00:00Z'),
};
const quote: PricingQuote = {
  country: 'KE',
  active_students: '76',
  region: 'KENYA',
  currency: 'KES',
  period: 'term',
  period_starts_at: now.toISOString(),
  unit_minor: '10000',
  minimum_minor: '750000',
  subtotal_minor: '760000',
  amount_minor: '760000',
  minimum_applied: false,
  tax: null,
  prepaid: true,
  all_modules: true,
  setup_fee_minor: '0',
  sms_pricing: 'at_cost',
  price_list_version_id: 'price-1',
  region_map_version_id: 'map-1',
  trial_terms_version_id: 'trial-1',
};
const part = { id: 'v', version: 1, effective_at: '2027-01-01', tax: null };
const prices: PublicPrices = {
  price_list: {
    ...part,
    prices: { KENYA: quote, AFRICA: quote, WORLD: quote },
  },
  region_map: { ...part, countries: { KE: 'KENYA' } },
  trial_terms: { ...part, terms: { length_days: 14, sms_allowance: 0 } },
};
const unavailable = (reason: string) => ({
  code: ErrorCode.OFFER_UNAVAILABLE,
  details: { reason },
});
function setup() {
  const sql: jest.Mocked<PricingSqlPort> = { document: jest.fn() };
  const authority: jest.Mocked<PricingAuthorityPort> = {
    school: jest.fn().mockResolvedValue(scope),
  };
  const service = new PlatformPricingService(sql, authority, () => now);
  return { sql, authority, service };
}

describe('PlatformPricingService candidate boundary', () => {
  it('uses the server clock for both public surfaces and quote previews, without caching', async () => {
    const { sql, service } = setup();
    sql.document.mockResolvedValue(prices);
    expect(await service.publicPrices()).toEqual(prices);
    expect(sql.document).toHaveBeenLastCalledWith(
      'SELECT public.platform_pricing_public_prices($1) AS document',
      [now],
    );
    sql.document.mockResolvedValue(quote);
    expect(await service.quote('UG', '101')).toEqual(quote);
    expect(sql.document).toHaveBeenLastCalledWith(
      'SELECT public.platform_pricing_quote($1,$2::numeric,$3) AS document',
      ['UG', '101', now],
    );
    sql.document.mockResolvedValue(prices);
    await service.publicPrices();
    expect(sql.document).toHaveBeenCalledTimes(3);
    const defaultClock = new PlatformPricingService(sql, setup().authority);
    await defaultClock.publicPrices();
    expect(sql.document).toHaveBeenLastCalledWith(
      'SELECT public.platform_pricing_public_prices($1) AS document',
      [expect.any(Date)],
    );
  });

  it('uses only authoritative school, active-enrolment count and billing-window fields', async () => {
    const { sql, authority, service } = setup();
    sql.document.mockResolvedValue(quote);
    expect(await service.schoolQuote('actor-1', 'requested-school')).toEqual(
      quote,
    );
    expect(authority.school).toHaveBeenCalledWith(
      'actor-1',
      'requested-school',
    );
    expect(sql.document).toHaveBeenLastCalledWith(
      "SELECT COALESCE(public.platform_pricing_accepted($1,$2,$5)->'quote', public.platform_pricing_quote($3,$4::numeric,$5)) AS document",
      [scope.tenantId, scope.schoolId, 'KE', '76', now],
    );
    expect(await service.accept('actor-1', 'requested-school', quote)).toEqual(
      quote,
    );
    expect(sql.document).toHaveBeenLastCalledWith(
      'SELECT public.platform_pricing_accept($1,$2,$3,$4::numeric,$5,$6,$7::jsonb,$8) AS document',
      [
        scope.tenantId,
        scope.schoolId,
        'KE',
        '76',
        now,
        scope.periodEndsAt,
        JSON.stringify(quote),
        'actor-1',
      ],
    );
    await service.accepted('actor-1', 'requested-school');
    expect(sql.document).toHaveBeenLastCalledWith(
      'SELECT public.platform_pricing_accepted($1,$2,$3) AS document',
      [scope.tenantId, scope.schoolId, now],
    );
  });

  it('has no publication path of its own: a version exists only by two-person approval', () => {
    expect(
      Object.getOwnPropertyNames(PlatformPricingService.prototype).sort(),
    ).toEqual([
      'accept',
      'accepted',
      'constructor',
      'publicPrices',
      'quote',
      'schoolQuote',
    ]);
  });

  it('denies all scoped reads and acceptance before database access', async () => {
    const { sql, authority, service } = setup();
    authority.school.mockRejectedValue(new Error('school authority denied'));
    await expect(
      service.schoolQuote('actor-1', 'foreign-school'),
    ).rejects.toThrow('school authority denied');
    await expect(
      service.accept('actor-1', 'foreign-school', quote),
    ).rejects.toThrow('school authority denied');
    await expect(service.accepted('actor-1', 'foreign-school')).rejects.toThrow(
      'school authority denied',
    );
    expect(sql.document).not.toHaveBeenCalled();
  });

  it.each(['price_list', 'region_map', 'trial_terms'] as const)(
    'says unavailable with a stable code, never a partial or default price, without an approved %s',
    async (missing) => {
      const { sql, service } = setup();
      sql.document.mockResolvedValue({ ...prices, [missing]: null });
      await expect(service.publicPrices()).rejects.toMatchObject(
        unavailable('no_approved_price_version'),
      );
    },
  );

  it('gives quote, school quote and acceptance one stable code when the database has no price', async () => {
    const { sql, service } = setup();
    sql.document.mockRejectedValue(new Error('Pricing unavailable'));
    for (const attempt of [
      () => service.quote('KE', '1'),
      () => service.schoolQuote('actor-1', 'school-1'),
      () => service.accept('actor-1', 'school-1', quote),
    ])
      await expect(attempt()).rejects.toMatchObject(
        unavailable('pricing_unavailable'),
      );
    const other = new Error('Pricing reconfirmation required');
    sql.document.mockRejectedValue(other);
    await expect(service.accept('actor-1', 'school-1', quote)).rejects.toBe(
      other,
    );
  });

  it('does not fabricate data when the canonical database is unavailable', async () => {
    const { sql, service } = setup();
    sql.document.mockRejectedValue(new Error('pricing database unavailable'));
    await expect(service.publicPrices()).rejects.toThrow(
      'pricing database unavailable',
    );
  });
});

describe('PostgresPricingAdapter', () => {
  it('transports parameters exactly and requires one canonical document', async () => {
    const pool = new Pool();
    const query = jest.spyOn(pool, 'query');
    const adapter = new PostgresPricingAdapter(pool);
    query.mockResolvedValue({
      command: 'SELECT',
      rowCount: 1,
      oid: 0,
      fields: [],
      rows: [{ document: quote }],
    });
    expect(
      await adapter.document('SELECT function($1) AS document', ['value-1']),
    ).toEqual(quote);
    expect(query).toHaveBeenCalledWith('SELECT function($1) AS document', [
      'value-1',
    ]);
    for (const rows of [
      [],
      [{ document: undefined }],
      [{ document: quote }, { document: quote }],
    ]) {
      query.mockResolvedValue({
        command: 'SELECT',
        rowCount: rows.length,
        oid: 0,
        fields: [],
        rows,
      });
      await expect(adapter.document('SELECT', [])).rejects.toThrow(
        'no canonical document',
      );
    }
    query.mockResolvedValue({
      command: 'SELECT',
      rowCount: 1,
      oid: 0,
      fields: [],
      rows: [{ document: null }],
    });
    expect(await adapter.document('SELECT', [])).toBeNull();
    query.mockRestore();
    await pool.end();
  });
});
