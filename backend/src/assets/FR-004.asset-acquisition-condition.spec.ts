import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ValidationPipe } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  appendConditionEvent,
  readConditionHistory,
} from './asset-condition.helper';
import {
  readAcquisitions,
  recordRegistrationAcquisition,
} from './asset-acquisition.helper';
import { assertNoInPlaceConditionWrite } from './assets-write.helper';
import { type AssetLeafContext } from './asset-stock-model.helper';
import { AssetEvidenceConditionEventDto } from './dto/asset-evidence.dto';
import { UpdateAssetDto } from './dto/assets.dto';

/**
 * FR-004 (BP-BLUEPRINT-0751-001): an asset is bound to acquisition evidence
 * with exact purchase money and currency, warranty, and versioned condition
 * and location records; the version chain is a compare-and-set and history is
 * never overwritten.
 */

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL_A = '70000000-0000-4000-8000-000000000001';
const SCHOOL_B = '70000000-0000-4000-8000-000000000002';
const ASSET = '80000000-0000-4000-8000-000000000001';
const CATEGORY = '30000000-0000-4000-8000-000000000001';
const ACTOR = '40000000-0000-4000-8000-000000000001';
const INTENT = '50000000-0000-4000-8000-000000000001';
const ctxA: AssetLeafContext = { tenantId: TENANT, leafIds: [SCHOOL_A] };

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

function eventDto(over: Record<string, unknown> = {}) {
  return Object.assign(new AssetEvidenceConditionEventDto(), {
    intent_id: INTENT,
    baseVersion: 1,
    condition: 'fair',
    ...over,
  });
}

/** One asset in school A at condition version 1 (OPENING). */
function world(
  opts: { classCode?: string | null; raceOnCreate?: boolean } = {},
) {
  const events: Record<string, any>[] = [
    {
      id: 'v1',
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      asset_id: ASSET,
      version_no: 1,
      base_version: null,
      event_type: 'OPENING',
      condition: 'good',
      location: 'Lab 1',
      reason: null,
      intent_id: null,
      intent_digest: null,
      created_by: null,
      created_at: new Date('2026-01-01T00:00:00Z'),
    },
  ];
  const asset = {
    id: ASSET,
    organization_id: SCHOOL_A,
    asset_category_id: CATEGORY,
    condition: 'good',
    location: 'Lab 1',
  };
  const audits: any[] = [];
  const assetUpdates: any[] = [];
  const latest = (where: any) =>
    events
      .filter(
        (e) => e.tenant_id === where.tenant_id && e.asset_id === where.asset_id,
      )
      .sort((a, b) => b.version_no - a.version_no)[0] ?? null;
  const chained = auditFactsFake();
  const db: any = {
    assets: {
      findFirst: jest.fn(({ where }: any) =>
        Promise.resolve(
          where.id === ASSET &&
            where.tenant_id === TENANT &&
            where.organization_id.in.includes(asset.organization_id)
            ? asset
            : null,
        ),
      ),
      updateMany: jest.fn(({ where, data }: any) => {
        assetUpdates.push({ where, data });
        return Promise.resolve({ count: 1 });
      }),
    },
    asset_categories: {
      findFirst: jest.fn().mockResolvedValue({
        asset_class_code:
          opts.classCode === undefined ? 'ORDINARY_FURNITURE' : opts.classCode,
      }),
    },
    asset_condition_events: {
      findFirst: jest.fn(({ where }: any) =>
        Promise.resolve(
          where.intent_id
            ? (events.find(
                (e) =>
                  e.tenant_id === where.tenant_id &&
                  e.intent_id === where.intent_id,
              ) ?? null)
            : latest(where),
        ),
      ),
      findMany: jest.fn(({ where, take }: any) =>
        Promise.resolve(
          events
            .filter(
              (e) =>
                e.tenant_id === where.tenant_id &&
                e.asset_id === where.asset_id,
            )
            .sort((a, b) => b.version_no - a.version_no)
            .slice(0, take),
        ),
      ),
      create: jest.fn(({ data }: any) => {
        if (opts.raceOnCreate) {
          return Promise.reject(
            Object.assign(new Error('unique'), { code: 'P2002' }),
          );
        }
        if (
          events.some(
            (e) =>
              e.asset_id === data.asset_id && e.version_no === data.version_no,
          )
        ) {
          return Promise.reject(
            Object.assign(new Error('unique'), { code: 'P2002' }),
          );
        }
        const row = {
          id: `v${events.length + 1}`,
          created_at: new Date(),
          ...data,
        };
        events.push(row);
        return Promise.resolve(row);
      }),
    },
    asset_acquisitions: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(({ data }: any) =>
        Promise.resolve({ id: 'acq-1', created_at: new Date(), ...data }),
      ),
    },
    ...chained,
    audit_logs: {
      create: jest.fn(({ data }: any) => {
        audits.push(data);
        return Promise.resolve(data);
      }),
    },
  };
  db.$transaction = jest.fn((fn: (tx: any) => unknown) => fn(db));
  return {
    db: db as PrismaService,
    events,
    audits,
    assetUpdates,
    chained,
  };
}

describe('FR-004 BP-BLUEPRINT-0751-001: versioned condition and location', () => {
  it('appends version base+1, projects it onto the asset and audits it in one transaction', async () => {
    const w = world();
    const out = await appendConditionEvent(
      w.db,
      ctxA,
      ACTOR,
      ASSET,
      eventDto(),
    );
    expect(out).toMatchObject({
      version_no: 2,
      base_version: 1,
      event_type: 'CHANGED',
      condition: 'fair',
      location: 'Lab 1',
      replayed: false,
    });
    expect(w.events).toHaveLength(2);
    expect(w.events[0]).toMatchObject({ version_no: 1, condition: 'good' });
    expect(w.assetUpdates[0].where).toEqual({
      id: ASSET,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
    });
    expect(w.audits[0].changes.event).toBe('asset.condition.appended');
    expect((w.db as any).$transaction).toHaveBeenCalledTimes(1);
    // Feature 15 FR-002: the chained audit fact lands in the same transaction.
    const facts = w.chained.audit_facts.create.mock.calls;
    expect(facts).toHaveLength(1);
    expect(facts[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      catalogue_operation_id: w.audits[0].action,
    });
  });

  it('refuses a stale base version with ASSET.CONDITION.STALE and writes nothing', async () => {
    const w = world();
    await expect(
      appendConditionEvent(
        w.db,
        ctxA,
        ACTOR,
        ASSET,
        eventDto({ baseVersion: 0 }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'ASSET.CONDITION.STALE' },
      status: 409,
    });
    expect(w.events).toHaveLength(1);
    expect(w.assetUpdates).toHaveLength(0);
    expect(w.audits).toHaveLength(0);
  });

  it('answers a lost unique race on the version key as stale, never a 500', async () => {
    const w = world({ raceOnCreate: true });
    await expect(
      appendConditionEvent(w.db, ctxA, ACTOR, ASSET, eventDto()),
    ).rejects.toMatchObject({ response: { code: 'ASSET.CONDITION.STALE' } });
  });

  it('replays the same intent and refuses a changed payload under that intent', async () => {
    const w = world();
    await appendConditionEvent(w.db, ctxA, ACTOR, ASSET, eventDto());
    const again = await appendConditionEvent(
      w.db,
      ctxA,
      ACTOR,
      ASSET,
      eventDto(),
    );
    expect(again).toMatchObject({ version_no: 2, replayed: true });
    expect(w.events).toHaveLength(2);
    await expect(
      appendConditionEvent(
        w.db,
        ctxA,
        ACTOR,
        ASSET,
        eventDto({ condition: 'poor' }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('carries the unchanged field forward from the base version', async () => {
    const w = world();
    const out = await appendConditionEvent(
      w.db,
      ctxA,
      ACTOR,
      ASSET,
      eventDto({ condition: undefined, location: 'Store 3' }),
    );
    expect(out).toMatchObject({ condition: 'good', location: 'Store 3' });
  });

  it('is a 404 for an asset outside the caller school leaves', async () => {
    const w = world();
    await expect(
      appendConditionEvent(
        w.db,
        { tenantId: TENANT, leafIds: [SCHOOL_B] },
        ACTOR,
        ASSET,
        eventDto(),
      ),
    ).rejects.toMatchObject({ response: { code: 'ASSET.REGISTER.NOT_FOUND' } });
    expect(w.events).toHaveLength(1);
  });

  it('stays disabled for a class that is not enabled', async () => {
    const w = world({ classCode: null });
    await expect(
      appendConditionEvent(w.db, ctxA, ACTOR, ASSET, eventDto()),
    ).rejects.toMatchObject({ response: { code: 'ASSET.CLASS.NOT_ENABLED' } });
  });

  it('reads history newest first with the current version and tenant+leaf predicates', async () => {
    const w = world();
    await appendConditionEvent(w.db, ctxA, ACTOR, ASSET, eventDto());
    const page = await readConditionHistory(w.db, ctxA, ASSET, {
      limit: 500,
    } as any);
    expect(page.current_version).toBe(2);
    expect(page.items.map((i) => i.version_no)).toEqual([2, 1]);
    const call = (w.db as any).asset_condition_events.findMany.mock.calls[0][0];
    expect(call.where.tenant_id).toBe(TENANT);
    expect(call.take).toBeLessThanOrEqual(101);
    const assetCall = (w.db as any).assets.findFirst.mock.calls.at(-1)[0];
    expect(assetCall.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL_A] },
    });
  });

  it('refuses an event that changes neither condition nor location', async () => {
    await expect(
      pipe.transform(
        { intent_id: INTENT, baseVersion: 1 },
        { type: 'body', metatype: AssetEvidenceConditionEventDto },
      ),
    ).rejects.toBeDefined();
  });
});

describe('FR-004 BP-BLUEPRINT-0751-001: PATCH never overwrites condition or location', () => {
  it.each(['condition', 'location'])(
    'UpdateAssetDto refuses %s with the typed ASSET.CONDITION.APPEND_ONLY constraint',
    async (key) => {
      const err: any = await pipe
        .transform({ [key]: 'x' }, { type: 'body', metatype: UpdateAssetDto })
        .catch((e) => e);
      const body = JSON.stringify(err.getResponse());
      expect(body).toContain('ASSET.CONDITION.APPEND_ONLY');
    },
  );

  it('UpdateAssetDto still accepts an edit without those keys', async () => {
    await expect(
      pipe.transform(
        { asset_name: 'Projector' },
        { type: 'body', metatype: UpdateAssetDto },
      ),
    ).resolves.toMatchObject({ asset_name: 'Projector' });
  });

  it('the persistence boundary refuses them too', () => {
    expect(() => assertNoInPlaceConditionWrite({ location: 'Hall' })).toThrow(
      expect.objectContaining({ code: 'ASSET.CONDITION.APPEND_ONLY' }),
    );
    expect(() =>
      assertNoInPlaceConditionWrite({ asset_name: 'x' }),
    ).not.toThrow();
  });
});

describe('FR-004 BP-BLUEPRINT-0751-001: acquisition evidence with exact money', () => {
  it('records the registration acquisition with exact money and its currency, audited', async () => {
    const w = world();
    const acq = await recordRegistrationAcquisition(w.db as any, {
      tenantId: TENANT,
      organizationId: SCHOOL_A,
      assetId: ASSET,
      actorId: ACTOR,
      purchaseDate: new Date('2025-01-15'),
      purchasePrice: new Prisma.Decimal('25000.50'),
      purchaseCurrency: 'KES',
      supplier: 'Acme',
      warrantyExpiry: '2027-01-15',
    });
    expect(acq.purchase_amount?.toString()).toBe('25000.5');
    expect(acq.currency).toBe('KES');
    expect(acq.source).toBe('REGISTRATION');
    expect(acq.evidence_file_id).toBeNull();
    expect(w.audits[0].changes).toMatchObject({
      event: 'asset.acquisition.recorded',
      amount: '25000.5',
      currency: 'KES',
    });
  });

  it('pages acquisitions at most 100 per page inside tenant and leaf', async () => {
    const w = world();
    await readAcquisitions(w.db, ctxA, ASSET, { limit: 100 } as any);
    const call = (w.db as any).asset_acquisitions.findMany.mock.calls[0][0];
    expect(call.where).toMatchObject({ tenant_id: TENANT, asset_id: ASSET });
    expect(call.take).toBe(101);
  });
});
