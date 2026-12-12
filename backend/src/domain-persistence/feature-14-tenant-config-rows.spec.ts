// Feature 14 whole-row proof for FR-012 (BP-TENANT-CONFIG-VERSION-001) and the
// NOT_PROVEN record for FR-011 (BP-TENANT-ARCHIVE-001).
//
// FR-012 runs the production TenantConfigVersionService and SchoolCalendarReader
// over an in-memory store with Prisma's filter semantics (an undefined
// predicate matches everything, null matches only null). The store refuses any
// model the services are not expected to touch, so a write to anything but
// tenant_config_versions fails the test. TENANT_CONFIG_KEY_REGISTRY is empty in
// production (which keys exist is an open feature 14 question), so the proof
// registers one fixture school.calendar key for its duration only.
import { Test } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { ARCHIVE_ALLOWED_FROM } from '../common/graph-domain-persistence-policy-helper';
import { SchoolCalendarReader } from './school-calendar-read.helper';
import {
  TENANT_CONFIG_KEY_REGISTRY,
  type TenantConfigKeyDefinition,
} from './tenant-config-registry.helper';
import { TenantConfigVersionService } from './tenant-config-version.service';
import { lookupLifecycleEdge } from './tenant-lifecycle-edges.helper';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const OTHER_TENANT = '00000000-0000-4000-8000-0000000000a2';
const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
const ACTOR = '00000000-0000-4000-8000-0000000000e1';
const KEY = 'school.calendar';

type Row = Record<string, unknown>;

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([field, want]) => {
    if (want === undefined) return true; // Prisma: undefined = no filter
    const have = row[field];
    if (want && typeof want === 'object' && !(want instanceof Date)) {
      const lte = (want as { lte?: Date }).lte;
      return lte !== undefined && have instanceof Date && have <= lte;
    }
    if (want instanceof Date)
      return have instanceof Date && have.getTime() === want.getTime();
    return have === want;
  });
}

function ordered(rows: Row[], orderBy?: Row | Row[]): Row[] {
  const keys = (
    Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : []
  ).flatMap((o) => Object.entries(o));
  return [...rows].sort((a, b) => {
    for (const [field, dir] of keys) {
      const x =
        a[field] instanceof Date ? +(a[field] as Date) : (a[field] as number);
      const y =
        b[field] instanceof Date ? +(b[field] as Date) : (b[field] as number);
      if (x !== y) return dir === 'desc' ? y - x : x - y;
    }
    return 0;
  });
}

/** In-memory store; any model not listed here throws when touched. */
function store() {
  const writes: string[] = [];
  const catalogue = Object.freeze([
    Object.freeze({ key: KEY, value: { terms: 3 } }),
  ]);
  const versions: Row[] = [
    // A tenant-null row: never a global override for anyone.
    {
      tenant_id: null,
      organization_id: SCHOOL,
      key: KEY,
      version: 99,
      schema_version: 1,
      effective_from: new Date('2025-01-01T00:00:00.000Z'),
      value: { label: 'global' },
      request_digest: 'g',
      intent_id: 'g',
    },
    // Another tenant's row for the same school id and key.
    {
      tenant_id: OTHER_TENANT,
      organization_id: SCHOOL,
      key: KEY,
      version: 7,
      schema_version: 1,
      effective_from: new Date('2025-06-01T00:00:00.000Z'),
      value: { label: 'foreign' },
      request_digest: 'f',
      intent_id: 'f',
    },
  ];
  const reads: string[] = [];
  const models = {
    organizations: {
      findFirst: async ({ where }: { where: Row }) => {
        reads.push('organizations');
        return matches({ id: SCHOOL, tenant_id: TENANT }, where)
          ? { id: SCHOOL }
          : null;
      },
    },
    tenants: {
      findUnique: async () => {
        reads.push('tenants');
        return { timezone: 'Africa/Nairobi' };
      },
    },
    tenant_lifecycle_transitions: {
      findFirst: async () => {
        reads.push('tenant_lifecycle_transitions');
        return null;
      },
    },
    tenant_config_versions: {
      findFirst: async (args: { where: Row; orderBy?: Row | Row[] }) => {
        reads.push('tenant_config_versions');
        return (
          ordered(
            versions.filter((r) => matches(r, args.where)),
            args.orderBy,
          )[0] ?? null
        );
      },
      findMany: async (args: { where: Row; orderBy?: Row | Row[] }) => {
        reads.push('tenant_config_versions');
        return ordered(
          versions.filter((r) => matches(r, args.where)),
          args.orderBy,
        );
      },
      create: async ({ data }: { data: Row }) => {
        writes.push('tenant_config_versions.create');
        const row = { ...data };
        versions.push(row);
        return row;
      },
    },
  };
  const db: Row = new Proxy(
    {
      ...models,
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(db),
    },
    {
      get(target, prop: string) {
        if (prop in target) return (target as Row)[prop];
        if (prop === 'then') return undefined;
        throw new Error(`unexpected model touched: ${prop}`);
      },
    },
  );
  const audit = {
    logAwait: jest.fn(async () => {
      writes.push('audit');
    }),
  };
  return { db, audit, writes, reads, versions, catalogue };
}

const actor = {
  tenantId: TENANT,
  actorId: ACTOR,
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};

const FIXTURE_KEY: TenantConfigKeyDefinition = {
  schemaVersion: 1,
  keys: ['terms'],
  validate: (v) =>
    !!v &&
    typeof v === 'object' &&
    typeof (v as { terms?: unknown }).terms === 'number',
};

describe('feature 14 tenant configuration and archive rows (US-14.3, US-14.4)', () => {
  const registry = TENANT_CONFIG_KEY_REGISTRY as Record<
    string,
    TenantConfigKeyDefinition
  >;

  beforeAll(() => {
    jest.useFakeTimers({
      doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
    });
    registry[KEY] = FIXTURE_KEY;
  });

  afterAll(() => {
    delete registry[KEY];
    jest.useRealTimers();
  });

  it('feature 14 BP-TENANT-CONFIG-VERSION-001 FR-012: a tenant override is a new scoped version that leaves the platform catalogue unchanged, missing tenant scope selects no override, and the historical school calendar keeps its effective version', async () => {
    const s = store();
    const before = JSON.stringify(s.catalogue);
    const mod = await Test.createTestingModule({
      providers: [
        TenantConfigVersionService,
        SchoolCalendarReader,
        { provide: PrismaService, useValue: s.db },
        { provide: AuditService, useValue: s.audit },
      ],
    }).compile();
    const service = mod.get(TenantConfigVersionService);
    const reader = mod.get(SchoolCalendarReader);

    // Version 1 on 5 Jan 2026 (Nairobi), then the override is updated on
    // 4 May 2026: each write appends one scoped row and one audit fact.
    jest.setSystemTime(new Date('2026-01-05T06:00:00.000Z'));
    const v1 = await service.put(actor, KEY, {
      value: { terms: 3 },
      base_version: 0,
      organization_id: SCHOOL,
      intent_id: '00000000-0000-4000-8000-0000000000f1',
    });
    jest.setSystemTime(new Date('2026-05-04T06:00:00.000Z'));
    const v2 = await service.put(actor, KEY, {
      value: { terms: 2 },
      base_version: 1,
      organization_id: SCHOOL,
      intent_id: '00000000-0000-4000-8000-0000000000f2',
    });
    expect([v1.version, v1.effective_from]).toEqual([1, '2026-01-05']);
    expect([v2.version, v2.effective_from]).toEqual([2, '2026-05-04']);
    expect(s.writes).toEqual([
      'tenant_config_versions.create',
      'audit',
      'tenant_config_versions.create',
      'audit',
    ]);
    // The platform catalogue is untouched and the first version still exists.
    expect(JSON.stringify(s.catalogue)).toBe(before);
    expect(
      s.versions
        .filter((r) => r.tenant_id === TENANT)
        .map((r) => [r.version, r.value]),
    ).toEqual([
      [1, { terms: 3 }],
      [2, { terms: 2 }],
    ]);

    // Missing tenant or school scope selects nothing and reads nothing; the
    // tenant-null row is never taken as a global override.
    const readsBefore = s.reads.length;
    await expect(
      service.effectiveOn(
        { tenantId: null, organizationId: SCHOOL },
        KEY,
        new Date('2026-03-10T00:00:00.000Z'),
      ),
    ).resolves.toBeNull();
    await expect(
      service.effectiveOn(
        { tenantId: TENANT, organizationId: null },
        KEY,
        new Date('2026-03-10T00:00:00.000Z'),
      ),
    ).resolves.toBeNull();
    await expect(
      reader.effectiveOn(
        { ...actor, tenantId: '' },
        { organization_id: SCHOOL, on: '2026-03-10' },
      ),
    ).rejects.toMatchObject({
      response: { code: 'PERSISTENCE.RESOURCE.NOT_FOUND' },
    });
    expect(s.reads.length).toBe(readsBefore);

    // The historical school calendar keeps the version effective then; a day
    // before the tenant's first version has none (not the null or foreign row).
    await expect(
      reader.effectiveOn(actor, { organization_id: SCHOOL, on: '2026-03-10' }),
    ).resolves.toMatchObject({ version: 1, effective_from: '2026-01-05' });
    await expect(
      reader.effectiveOn(actor, { organization_id: SCHOOL, on: '2026-05-04' }),
    ).resolves.toMatchObject({ version: 2, effective_from: '2026-05-04' });
    await expect(
      reader.effectiveOn(actor, { organization_id: SCHOOL, on: '2025-12-31' }),
    ).resolves.toMatchObject({ version: null, effective_from: null });
    await expect(
      service.effectiveOn(
        { tenantId: TENANT, organizationId: SCHOOL },
        KEY,
        new Date('2026-03-10T00:00:00.000Z'),
      ),
    ).resolves.toMatchObject({ version: 1, value: { terms: 3 } });
  });

  it('feature 14 BP-TENANT-ARCHIVE-001 FR-011 NOT_PROVEN (no tenant can be archived: ARCHIVE_ALLOWED_FROM is empty because the archivable source states are an undecided owner question, so the archive and restore transition itself never runs outside injected test rows)', () => {
    // What holds elsewhere (FR-011 tenant effect gate and US-14.4 specs): the
    // effect gate refuses new job, session, provider and local-client effects
    // once an archive is in force, restore is allowed only from ARCHIVED, and
    // the edge matrix is explicit. The gap pinned here:
    expect(ARCHIVE_ALLOWED_FROM).toEqual([]);
    for (const from of [
      'PENDING',
      'ACTIVE',
      'RESTRICTED',
      'SUSPENDED',
      'CANCELED',
      'ARCHIVED',
      null,
    ] as const) {
      expect(lookupLifecycleEdge('archive', from).status).not.toBe('ALLOWED');
    }
    expect(lookupLifecycleEdge('archive', 'SUSPENDED').status).toBe(
      'UNDECIDED',
    );
  });
});
