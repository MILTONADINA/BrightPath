import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import type { ValueProvider } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { firstValueFrom, of } from 'rxjs';
import { ResponseInterceptor } from '../../common/interceptors/response.interceptor';
import { RESPONSE_DTO_KEY } from '../../common/validation/response-projection';
import {
  ASSET_JOURNEY_ADMITTED_OPERATIONS,
  ASSET_JOURNEY_OPERATION_KEY,
  AssetJourneyAdmissionGuard,
  RELEASE_OPERATION_DISABLED,
} from './asj-admission.guard';
import { AssetJourneyAlertsController } from './asj-alerts.controller';
import { AssetJourneyAlertsService } from './asj-alerts.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  addDays,
  calendarDay,
  daysUntil,
  expiryWarningDays,
  isLowStock,
  type AlertRow,
} from './asj-alerts.helper';
import {
  AssetJourneyAlertsPageDto,
  AssetJourneyAlertsQueryDto,
} from './dto/asj-alerts.dto';

const ROW = 'BP-BLUEPRINT-0761-001 FR-016';
const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '33333333-3333-4333-8333-333333333333';
const ADMIN = '44444444-4444-4444-8444-444444444444';
const NOW = new Date('2026-12-12T12:00:00Z');
const TODAY = '2026-12-12';

interface Lot {
  tenant_id: string;
  organization_id: string;
  item_id: string;
  item_name: string;
  unit: string | null;
  lot: string | null;
  expiry: string;
  quantity: string;
}
interface Item {
  id: string;
  tenant_id: string;
  organization_id: string;
  is_active: boolean;
  item_name: string;
  unit: string | null;
  quantity: number | null;
  reorder_level: Prisma.Decimal | null;
}
type Roles = Array<{ role: string; organization_id: string | null }>;

/**
 * A read-only database fake that APPLIES the predicates the service sends, so
 * an omitted tenant or school predicate leaks rows into the result. It has no
 * write method at all: an alert that tried to order, pay or change stock would
 * throw.
 */
async function makeDb(opts: {
  lots?: Lot[];
  items?: Item[];
  roles?: Roles;
  timezone?: string;
  tenant?: string | null;
}) {
  const sqlTexts: string[] = [];
  const tenant = opts.tenant === undefined ? TENANT : opts.tenant;
  const db = {
    profiles: {
      findUnique: jest.fn(
        (args: { where: { id: string; tenant_id?: string } }) =>
          Promise.resolve(
            args.where.id === ADMIN &&
              (args.where.tenant_id === undefined ||
                args.where.tenant_id === tenant)
              ? { tenant_id: tenant }
              : null,
          ),
      ),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          opts.roles ?? [{ role: 'admin', organization_id: SCHOOL }],
        ),
    },
    tenants: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ timezone: opts.timezone ?? 'UTC' }),
    },
    inventory_items: {
      findMany: jest.fn(
        (args: {
          where: {
            tenant_id: string;
            organization_id: string;
            is_active: boolean;
          };
        }) =>
          Promise.resolve(
            (opts.items ?? []).filter(
              (i) =>
                i.tenant_id === args.where.tenant_id &&
                i.organization_id === args.where.organization_id &&
                i.is_active === args.where.is_active,
            ),
          ),
      ),
    },
    $queryRaw: jest.fn((sql: Prisma.Sql) => {
      sqlTexts.push(sql.strings.join('?'));
      if (sql.strings.join('?').includes('LEFT JOIN')) {
        const [tenantId, orgId] = sql.values;
        return Promise.resolve(
          (opts.items ?? []).filter(
            (i) =>
              i.tenant_id === tenantId &&
              i.organization_id === orgId &&
              i.is_active,
          ),
        );
      }
      const [tenantId, orgId, from, to] = sql.values as string[];
      return Promise.resolve(
        (opts.lots ?? []).filter(
          (l) =>
            l.tenant_id === tenantId &&
            l.organization_id === orgId &&
            l.expiry >= from &&
            l.expiry <= to,
        ),
      );
    }),
  };
  const provider: ValueProvider<typeof db> = {
    provide: PrismaService,
    useValue: db,
  };
  const module = await Test.createTestingModule({
    providers: [AssetJourneyAlertsService, provider],
  }).compile();
  return {
    db,
    sqlTexts,
    service: module.get<AssetJourneyAlertsService>(AssetJourneyAlertsService),
  };
}

function lot(expiry: string, over: Partial<Lot> = {}): Lot {
  return {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    item_id: '55555555-5555-4555-8555-555555555555',
    item_name: 'Paracetamol',
    unit: 'box',
    lot: 'L1',
    expiry,
    quantity: '12.500000',
    ...over,
  };
}

function item(over: Partial<Item> = {}): Item {
  return {
    id: '66666666-6666-4666-8666-666666666666',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    is_active: true,
    item_name: 'Chalk',
    unit: 'box',
    quantity: 5,
    reorder_level: null,
    ...over,
  };
}

async function alerts(
  fake: Awaited<ReturnType<typeof makeDb>>,
  org = SCHOOL,
  cursor?: string,
  limit = 100,
): Promise<AlertRow[]> {
  const out = await fake.service.list(ADMIN, org, TENANT, cursor, limit, NOW);
  return out.data;
}

describe('FR-016 stock and expiry alerts for the school administrator', () => {
  // The LIVE_KEYSET cursor MAC key derives from this root (no new secret).
  const savedRoot = process.env.ENCRYPTION_KEY;
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'fr-016-alerts-test-root-0123456789abcdef';
  });
  afterAll(() => {
    if (savedRoot === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = savedRoot;
  });

  it.each([null, undefined, '', 'not-a-day', '2026-99-99'])(
    `${ROW}: invalid calendar input %s never becomes an expiry day`,
    (value) => {
      expect(calendarDay(value)).toBeNull();
    },
  );

  it.each(['not-a-day', '2026-99-99'])(
    `${ROW}: rejects invalid addDays input %s`,
    (value) => {
      expect(() => addDays(value, 30)).toThrow('today must be YYYY-MM-DD');
      expect(expiryWarningDays(value, TODAY)).toBeNull();
      expect(expiryWarningDays(TODAY, value)).toBeNull();
    },
  );

  it(`${ROW}: ignores invalid expiry rows without dropping valid alerts`, async () => {
    const fake = await makeDb({});
    // Exercise the service's defensive handling of invalid adapter results;
    // the ordinary predicate-aware fake correctly excludes these in SQL.
    fake.db.$queryRaw
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        lot('not-a-day'),
        lot('2026-99-99'),
        lot(addDays(TODAY, -1)),
        lot(addDays(TODAY, 31)),
        lot(TODAY, { lot: 'VALID' }),
      ]);
    const page = await fake.service.list(
      ADMIN,
      SCHOOL,
      TENANT,
      undefined,
      25,
      NOW,
    );
    expect(page.data.map((row) => [row.lot, row.days_to_expiry])).toEqual([
      ['VALID', 0],
    ]);
    expect(page.meta.total).toBe(1);
  });

  it(`${ROW}: the route binds its published page DTO to response projection`, () => {
    expect(
      Reflect.getMetadata(
        RESPONSE_DTO_KEY,
        AssetJourneyAlertsController.prototype.list,
      ),
    ).toBe(AssetJourneyAlertsPageDto);
  });

  it(`${ROW}: projection keeps every service field and drops undeclared page, row and meta fields`, async () => {
    const fake = await makeDb({
      items: [item()],
      lots: [lot(addDays(TODAY, 30))],
    });
    const page = await fake.service.list(
      ADMIN,
      SCHOOL,
      TENANT,
      undefined,
      25,
      NOW,
    );
    expect(page.data.map((row) => row.kind)).toEqual([
      'EXPIRING_SOON',
      'LOW_STOCK',
    ]);
    expect(page.pagination).toBe('LIVE_KEYSET');
    expect(page.next_cursor).toBeNull();
    expect(page.meta).toEqual({
      page: 1,
      limit: 25,
      total: 2,
      hasMore: false,
      truncated: false,
    });
    for (const row of page.data) {
      expect(Object.keys(row).sort()).toEqual([
        'days_to_expiry',
        'expiry',
        'item_id',
        'item_name',
        'kind',
        'lot',
        'quantity',
        'reorder_level',
        'unit',
      ]);
    }
    const payload = {
      ...page,
      internal_note: 'not-for-clients',
      data: page.data.map((row) => ({ ...row, internal_note: 'row-only' })),
      meta: { ...page.meta, internal_note: 'meta-only' },
    };
    const context = new ExecutionContextHost(
      [{ method: 'GET', headers: {} }, { statusCode: 200 }],
      AssetJourneyAlertsController,
      AssetJourneyAlertsController.prototype.list,
    );
    const result = await firstValueFrom(
      new ResponseInterceptor<typeof payload>().intercept(context, {
        handle: () => of(payload),
      }),
    );
    expect(result.success).toBe(true);
    expect(result.data).toStrictEqual(page);
  });

  it(`${ROW}: the controller uses only the authenticated principal tenant`, async () => {
    const fake = await makeDb({ items: [item()] });
    const controller = new AssetJourneyAlertsController(fake.service);
    const query = plainToInstance(AssetJourneyAlertsQueryDto, {
      organizationId: SCHOOL,
      tenant_id: OTHER_TENANT,
      page: 1,
      limit: 25,
    });
    const result = await controller.list(query, {
      user: { sub: ADMIN, tenant_id: TENANT },
    });
    expect(result.data.map((row) => row.item_id)).toEqual([item().id]);
    expect(fake.db.profiles.findUnique).toHaveBeenCalledWith({
      where: { id: ADMIN, tenant_id: TENANT },
      select: { tenant_id: true },
    });
    expect(fake.db.user_roles.findMany).toHaveBeenCalledWith({
      where: { user_id: ADMIN, tenant_id: TENANT },
      select: { role: true, organization_id: true },
      distinct: ['role', 'organization_id'],
    });
    await expect(
      controller.list(query, { user: { sub: ADMIN } }),
    ).rejects.toMatchObject({
      status: 403,
    });
    expect(fake.db.profiles.findUnique).toHaveBeenCalledTimes(1);
    expect(fake.db.$queryRaw).toHaveBeenCalledTimes(2);
  });

  it(`${ROW}: a profile outside the authenticated tenant reads no roles or stock`, async () => {
    const fake = await makeDb({ items: [item()], tenant: OTHER_TENANT });
    await expect(
      fake.service.list(ADMIN, SCHOOL, TENANT),
    ).rejects.toMatchObject({
      status: 403,
    });
    expect(fake.db.profiles.findUnique).toHaveBeenCalledWith({
      where: { id: ADMIN, tenant_id: TENANT },
      select: { tenant_id: true },
    });
    expect(fake.db.user_roles.findMany).not.toHaveBeenCalled();
    expect(fake.db.$queryRaw).not.toHaveBeenCalled();
  });

  it(`${ROW}: an absent authenticated tenant reads no profile or stock`, async () => {
    const fake = await makeDb({ items: [item()] });
    await expect(
      fake.service.list(ADMIN, SCHOOL, undefined),
    ).rejects.toMatchObject({
      status: 403,
    });
    expect(fake.db.profiles.findUnique).not.toHaveBeenCalled();
    expect(fake.db.user_roles.findMany).not.toHaveBeenCalled();
    expect(fake.db.$queryRaw).not.toHaveBeenCalled();
  });

  it(`${ROW}: a lot expiring in exactly 30 days alerts, 31 days does not`, async () => {
    const fake = await makeDb({
      lots: [
        lot(addDays(TODAY, 30), { lot: 'D30' }),
        lot(addDays(TODAY, 31), { lot: 'D31' }),
      ],
    });
    const rows = await alerts(fake);
    expect(rows.map((r) => r.lot)).toEqual(['D30']);
    expect(rows[0]).toMatchObject({
      kind: 'EXPIRING_SOON',
      expiry: '2027-01-11',
      days_to_expiry: 30,
      quantity: '12.500000',
    });
    expect(expiryWarningDays('2027-01-11', TODAY)).toBe(30);
    expect(expiryWarningDays('2027-01-12', TODAY)).toBeNull();
  });

  it(`${ROW}: a lot expiring today alerts and an already expired lot is not an expiry warning`, async () => {
    const fake = await makeDb({
      lots: [
        lot(TODAY, { lot: 'TODAY' }),
        lot(addDays(TODAY, -1), { lot: 'EXPIRED' }),
      ],
    });
    const rows = await alerts(fake);
    expect(rows.map((r) => r.lot)).toEqual(['TODAY']);
    expect(expiryWarningDays(addDays(TODAY, -1), TODAY)).toBeNull();
    // The window the query sends starts today, so expired lots are not read.
    const [, , from, to] = (fake.db.$queryRaw.mock.calls[1][0] as Prisma.Sql)
      .values;
    expect([from, to]).toEqual([TODAY, '2027-01-11']);
  });

  it(`${ROW}: the 30-day window uses the tenant calendar day, not the UTC day`, async () => {
    // 12:00Z on 12 Dec is already 13 Dec in UTC+14, so 12 Dec is expired there.
    const fake = await makeDb({
      timezone: 'Pacific/Kiritimati',
      lots: [
        lot('2026-12-12', { lot: 'GONE' }),
        lot('2026-12-13', { lot: 'T' }),
      ],
    });
    const rows = await alerts(fake);
    expect(rows.map((r) => [r.lot, r.days_to_expiry])).toEqual([['T', 0]]);
  });

  it(`${ROW}: a malformed or impossible calendar day is null, never NaN or a throw`, () => {
    expect(daysUntil('2026-1-5', TODAY)).toBeNull();
    expect(daysUntil('2026-12-32', TODAY)).toBeNull();
    expect(daysUntil(TODAY, 'today')).toBeNull();
    expect(daysUntil('2027-01-11', TODAY)).toBe(30);
    expect(calendarDay(null)).toBeNull();
    expect(calendarDay(undefined)).toBeNull();
    expect(calendarDay(new Date('2027-01-11T00:00:00Z'))).toBe('2027-01-11');
    expect(calendarDay('2027-01-11T00:00:00.000Z')).toBe('2027-01-11');
    expect(calendarDay('not-a-day')).toBeNull();
    expect(calendarDay('2026-12-32')).toBeNull();
  });

  it(`${ROW}: adding days to a malformed today is a RangeError, not a wrong date`, () => {
    expect(() => addDays('2026/12/12', 1)).toThrow(RangeError);
    expect(() => addDays('2026-12-32', 1)).toThrow(RangeError);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it(`${ROW}: an expiry row with a malformed day or outside the window is dropped, never shown`, async () => {
    const fake = await makeDb({});
    fake.db.$queryRaw
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        lot(TODAY, { lot: 'KEEP' }),
        lot('2026-12-3X', { lot: 'MALFORMED' }),
        lot('2026-12-32', { lot: 'IMPOSSIBLE' }),
        lot(addDays(TODAY, -1), { lot: 'EXPIRED' }),
        lot(addDays(TODAY, 31), { lot: 'TOO-FAR' }),
      ]);
    const rows = await alerts(fake);
    expect(rows.map((r) => r.lot)).toEqual(['KEEP']);
  });

  it(`${ROW}: quantity equal to the reorder level alerts, one above does not`, async () => {
    const fake = await makeDb({
      items: [
        item({
          id: 'a',
          quantity: 5,
          reorder_level: new Prisma.Decimal('5.00'),
        }),
        item({
          id: 'b',
          quantity: 6,
          reorder_level: new Prisma.Decimal('5.00'),
        }),
        item({
          id: 'c',
          quantity: 4,
          reorder_level: new Prisma.Decimal('5.50'),
        }),
      ],
    });
    const rows = await alerts(fake);
    expect(rows.map((r) => r.item_id)).toEqual(['a', 'c']);
    expect(rows[0]).toMatchObject({
      kind: 'LOW_STOCK',
      quantity: '5',
      reorder_level: '5',
    });
    expect(rows[1].reorder_level).toBe('5.5');
    expect(isLowStock(5, '5.00')).toBe(true);
    expect(isLowStock(6, '5.00')).toBe(false);
  });

  it(`${ROW}: an unset reorder level defaults to 10`, async () => {
    const fake = await makeDb({
      items: [
        item({ id: 'a', quantity: 10, reorder_level: null }),
        item({ id: 'b', quantity: 11, reorder_level: null }),
        item({ id: 'c', quantity: 0, reorder_level: null }),
      ],
    });
    const rows = await alerts(fake);
    expect(rows.map((r) => r.item_id)).toEqual(['a', 'c']);
    expect(rows.every((r) => r.reorder_level === '10')).toBe(true);
  });

  it(`${ROW}: a negative or missing quantity never alerts and never throws`, async () => {
    const fake = await makeDb({
      items: [
        item({ id: 'neg', quantity: -3, reorder_level: null }),
        item({ id: 'nul', quantity: null, reorder_level: null }),
      ],
    });
    await expect(alerts(fake)).resolves.toEqual([]);
    expect(isLowStock(Number.NaN, 10)).toBe(false);
    expect(isLowStock('abc', 10)).toBe(false);
    expect(isLowStock(-0.01, 10)).toBe(false);
    expect(isLowStock(undefined, 10)).toBe(false);
  });

  it(`${ROW}: another school's and another tenant's items never appear`, async () => {
    const fake = await makeDb({
      items: [
        item({ id: 'mine' }),
        item({ id: 'other-school', organization_id: OTHER_SCHOOL }),
        item({ id: 'other-tenant', tenant_id: OTHER_TENANT }),
        item({ id: 'inactive', is_active: false }),
      ],
      lots: [
        lot(addDays(TODAY, 5), { item_id: 'lot-mine' }),
        lot(addDays(TODAY, 5), {
          item_id: 'lot-other-school',
          organization_id: OTHER_SCHOOL,
        }),
        lot(addDays(TODAY, 5), {
          item_id: 'lot-other-tenant',
          tenant_id: OTHER_TENANT,
        }),
      ],
    });
    const rows = await alerts(fake);
    expect(rows.map((r) => r.item_id).sort()).toEqual(['lot-mine', 'mine']);
    const text = fake.sqlTexts[1];
    expect(text).toContain('m.tenant_id =');
    expect(text).toContain('m.organization_id =');
    expect(text).toContain('i.tenant_id = m.tenant_id');
  });

  it(`${ROW}: only a school administrator of that school receives alerts`, async () => {
    const teacher = await makeDb({
      roles: [{ role: 'teacher', organization_id: SCHOOL }],
    });
    await expect(alerts(teacher)).rejects.toMatchObject({ status: 403 });
    const bursar = await makeDb({
      roles: [{ role: 'parent', organization_id: SCHOOL }],
    });
    await expect(alerts(bursar)).rejects.toMatchObject({ status: 403 });
    const wrongSchool = await makeDb({
      roles: [{ role: 'admin', organization_id: OTHER_SCHOOL }],
    });
    await expect(alerts(wrongSchool)).rejects.toMatchObject({ status: 404 });
    const noTenant = await makeDb({ tenant: null });
    await expect(alerts(noTenant)).rejects.toMatchObject({ status: 403 });
    for (const f of [teacher, bursar, wrongSchool, noTenant]) {
      expect(f.db.inventory_items.findMany).not.toHaveBeenCalled();
      expect(f.db.$queryRaw).not.toHaveBeenCalled();
    }
  });

  it(`${ROW}: an alert is advisory only and reads without any write`, async () => {
    const fake = await makeDb({
      items: [item()],
      lots: [lot(addDays(TODAY, 1))],
    });
    expect(await alerts(fake)).toHaveLength(2);
    expect(Object.keys(fake.db.inventory_items)).toEqual(['findMany']);
    expect(fake.sqlTexts).toHaveLength(2);
    for (const text of fake.sqlTexts) {
      expect(text.trimStart().startsWith('SELECT')).toBe(true);
      expect(text).not.toMatch(/\b(INSERT|UPDATE|DELETE)\b/);
      expect(text).toContain("m.bucket = 'ON_HAND'");
    }
    expect(fake.sqlTexts[1]).toContain('HAVING SUM(m.quantity) > 0');
    expect(fake.sqlTexts[0]).toContain('i.min_stock_level AS reorder_level');
    expect(fake.sqlTexts[0]).toContain('COALESCE(SUM(m.quantity), 0)');
    expect(fake.sqlTexts[0]).toContain('m.organization_id = i.organization_id');
    expect(fake.sqlTexts[0]).toContain('m.tenant_id = i.tenant_id');
    expect(fake.db.inventory_items.findMany).not.toHaveBeenCalled();
  });

  it(`${ROW}: the alert list is paginated at 100 and reports truncation honestly`, async () => {
    const items = Array.from({ length: 130 }, (_, n) =>
      item({ id: `i${String(n).padStart(3, '0')}`, quantity: 1 }),
    );
    const fake = await makeDb({ items });
    const first = await fake.service.list(
      ADMIN,
      SCHOOL,
      TENANT,
      undefined,
      1000,
      NOW,
    );
    expect(first.data).toHaveLength(100);
    expect(first.meta).toMatchObject({
      page: 1,
      limit: 100,
      total: 130,
      hasMore: true,
      truncated: false,
    });
    const second = await fake.service.list(
      ADMIN,
      SCHOOL,
      TENANT,
      first.next_cursor!,
      1000,
      NOW,
    );
    expect(second.data).toHaveLength(30);
    expect(second.meta.hasMore).toBe(false);
    expect(second.next_cursor).toBeNull();

    const dto = plainToInstance(AssetJourneyAlertsQueryDto, {
      organizationId: 'not-a-uuid',
      limit: '101',
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property).sort()).toEqual([
      'limit',
      'organizationId',
    ]);
  });

  it(`${ROW}: the alert read is denied until a signed profile lists it`, () => {
    const handler = AssetJourneyAlertsController.prototype.list;
    expect(Reflect.getMetadata(ASSET_JOURNEY_OPERATION_KEY, handler)).toBe(
      'asset.alert.list',
    );
    expect(ASSET_JOURNEY_ADMITTED_OPERATIONS.has('asset.alert.list')).toBe(
      false,
    );
    const guards: unknown[] =
      Reflect.getMetadata(GUARDS_METADATA, AssetJourneyAlertsController) ?? [];
    expect(guards).toContain(AssetJourneyAdmissionGuard);
    const guard = new AssetJourneyAdmissionGuard(new Reflector());
    const ctx = new ExecutionContextHost(
      [],
      AssetJourneyAlertsController,
      handler,
    );
    expect(() => guard.canActivate(ctx)).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({ code: RELEASE_OPERATION_DISABLED }),
      }),
    );
    expect(Reflect.getMetadata('THROTTLER:LIMITlong', handler)).toBe(10);
  });
});
