import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuditService } from './audit.service';
import { AuditSearchService } from './audit-search.service';
import {
  AuditSearchSnapshotService,
  type AuditSearchPageQuery,
  type BoundAuditSearchCaller,
} from './audit-search-snapshot.service';
import { AuditSearchSnapshotController } from './audit-search-snapshot.controller';
import { UnverifiedAuditIntegritySource } from './audit-integrity-verdict.helper';
import { auditRow, inMemoryAuditPrisma } from './audit-search-fixture.helper';
import { TenantIsolationAuditSearchQueryDto } from './dto/tenant-isolation-audit-search.dto';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';
import {
  canonicalDigest,
  encodeBoundCursor,
} from '../common/page-consistency.helper';
import {
  canonicalAuditSearchBinding,
  signAuditSearchCursor,
} from './audit-search-bound-cursor.helper';

const caller: BoundAuditSearchCaller = {
  principalId: 'admin-a',
  tenantId: 't-1',
  operator: false,
  organizationIds: ['org-a'],
};
const operator: BoundAuditSearchCaller = {
  principalId: 'operator',
  tenantId: null,
  operator: true,
  organizationIds: [],
};

function setup(size = 7) {
  const rows = Array.from({ length: size }, (_, i) =>
    auditRow({
      id: `row-${String(i).padStart(3, '0')}`,
      created_at: new Date('2026-01-02T00:00:00Z'),
    }),
  );
  rows.push(
    auditRow({ school_id: 'school-b' }),
    auditRow({ tenant_id: 't-2' }),
  );
  const fake = inMemoryAuditPrisma(rows, [
    { id: 'school-a', tenant_id: 't-1', organization_id: 'org-a' },
    { id: 'school-b', tenant_id: 't-1', organization_id: 'org-b' },
    { id: 'school-c', tenant_id: 't-2', organization_id: 'org-c' },
  ]);
  const search = new AuditSearchService(
    fake.prisma,
    new AuditService(fake.prisma),
  );
  const service = new AuditSearchSnapshotService(
    fake.prisma,
    search,
    new UnverifiedAuditIntegritySource(),
  );
  const controller = new AuditSearchSnapshotController(service);
  const reads = jest.spyOn(fake.prisma.audit_logs, 'findMany');
  const counts = jest.spyOn(fake.prisma.audit_logs, 'count');
  const writes = jest.spyOn(fake.prisma.audit_logs, 'create');
  const clear = () => {
    reads.mockClear();
    counts.mockClear();
    writes.mockClear();
  };
  async function start(mode: string, filters: AuditSearchPageQuery = {}) {
    const snapshot =
      mode === 'SNAPSHOT'
        ? await service.createSnapshot(caller, {
            intent_id: 'intent',
            ...filters,
          })
        : undefined;
    const query = {
      ...filters,
      limit: 2,
      ...(snapshot ? { snapshot_id: snapshot.id } : {}),
    };
    const page = await service.page(caller, query);
    expect(page.meta.nextCursor).toEqual(expect.any(String));
    clear();
    return { query, cursor: page.meta.nextCursor!, page };
  }
  async function refuses(query: AuditSearchPageQuery, current = caller) {
    await expect(service.page(current, query)).rejects.toMatchObject({
      code: 'PAGE.CURSOR.INVALID',
      status: 400,
    });
    expect(reads).not.toHaveBeenCalled();
    expect(counts).not.toHaveBeenCalled();
    expect(writes).not.toHaveBeenCalled();
  }
  return {
    ...fake,
    rows,
    service,
    controller,
    search,
    reads,
    counts,
    clear,
    start,
    refuses,
  };
}

const filterChanges: [string, AuditSearchPageQuery][] = [
  ['actor', { actor_id: 'another' }],
  ['action', { action: 'DELETE' }],
  ['entity type', { entity_type: 'grades' }],
  ['entity', { entity_id: 'another' }],
  ['from', { created_from: '2026-01-01T00:00:00Z' }],
  ['to', { created_to: '2026-02-01T00:00:00Z' }],
  ['tenant selector', { tenant_id: 't-2' }],
];

describe('G4.2 canonical GET /audit/search authenticated continuation', () => {
  const savedRoot = process.env.ENCRYPTION_KEY;
  beforeEach(() => {
    process.env.ENCRYPTION_KEY =
      'p16-canonical-audit-test-root-0123456789abcdef';
    resetPurposeKeysForTest();
  });
  afterEach(() => {
    if (savedRoot === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = savedRoot;
    resetPurposeKeysForTest();
    jest.restoreAllMocks();
  });

  describe.each(['LIVE_KEYSET', 'SNAPSHOT'])('%s', (mode) => {
    it('traverses four tied-timestamp pages once, preserving first-unseen inclusive Prisma ordering', async () => {
      const { service, reads, start } = setup();
      const { query, page: first } = await start(mode);
      const ids = first.data.map((row) => row.id);
      let cursor = first.meta.nextCursor;
      while (cursor) {
        const page = await service.page(caller, { ...query, cursor });
        ids.push(...page.data.map((row) => row.id));
        expect(page.meta.consistency).toBe(mode);
        expect(page.meta.complete_cohort).toBe(mode === 'SNAPSHOT');
        for (const row of page.data) expect(row).not.toHaveProperty('changes');
        cursor = page.meta.nextCursor;
      }
      expect(ids).toEqual([
        'row-006',
        'row-005',
        'row-004',
        'row-003',
        'row-002',
        'row-001',
        'row-000',
      ]);
      expect(new Set(ids).size).toBe(7);
      expect(reads).toHaveBeenCalledTimes(3);
      expect(reads.mock.calls[0][0]).toMatchObject({
        cursor: { id: 'row-004' },
        skip: 0,
        take: 3,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      });
    });

    it.each(filterChanges)(
      'refuses changed %s before audit reads and counts',
      async (_name, over) => {
        const { start, refuses } = setup();
        const { query, cursor } = await start(mode);
        await refuses({ ...query, ...over, cursor });
      },
    );

    it('refuses removing a supplied filter', async () => {
      const { start, refuses } = setup();
      const { query, cursor } = await start(mode, { action: 'UPDATE' });
      const { action: _action, ...without } = query;
      await refuses({ ...without, cursor });
    });

    it('binds a changed school selector even when the granted scope stays the same', async () => {
      const { service, refuses, clear } = setup();
      const current = { ...caller, organizationIds: ['org-a', 'org-b'] };
      const filters = { school_id: 'school-a' };
      const snapshot =
        mode === 'SNAPSHOT'
          ? await service.createSnapshot(current, {
              ...filters,
              intent_id: 'multi-school',
            })
          : undefined;
      const query = {
        ...filters,
        limit: 2,
        ...(snapshot ? { snapshot_id: snapshot.id } : {}),
      };
      const page = await service.page(current, query);
      expect(page.meta.nextCursor).toEqual(expect.any(String));
      clear();
      await refuses(
        { ...query, cursor: page.meta.nextCursor!, school_id: 'school-b' },
        current,
      );
    });

    it('normalizes equivalent time filters without changing the continuation', async () => {
      const { service, start } = setup();
      const { query, cursor } = await start(mode, {
        created_from: '2026-01-01T00:00:00Z',
      });
      const next = await service.page(caller, {
        ...query,
        cursor,
        created_from: '2026-01-01T01:00:00+01:00',
      });
      expect(next.data.map((row) => row.id)).toEqual(['row-004', 'row-003']);
    });

    it('refuses a different school, tenant, principal, scope and lane', async () => {
      const { start, refuses } = setup();
      const { query, cursor } = await start(mode);
      await refuses(
        { ...query, cursor, school_id: 'school-b' },
        { ...caller, organizationIds: ['org-a', 'org-b'] },
      );
      await refuses(
        { ...query, cursor },
        { ...caller, organizationIds: ['org-b'] },
      );
      await refuses(
        { ...query, cursor },
        { ...caller, tenantId: 't-2', organizationIds: ['org-c'] },
      );
      await refuses(
        { ...query, cursor },
        { ...caller, principalId: 'admin-b' },
      );
      await refuses({ ...query, cursor }, operator);
    });

    it('refuses payload/expiry/binding/MAC edits, unsigned v4, unknown version and malformed cursors', async () => {
      const { start, refuses } = setup();
      const { query, cursor } = await start(mode);
      const parts = cursor.split('.');
      const payload = JSON.parse(
        Buffer.from(
          parts.length === 3 ? parts[1] : cursor,
          'base64url',
        ).toString('utf8'),
      );
      const altered = (field: string, value: unknown) => {
        const next = Buffer.from(
          JSON.stringify({ ...payload, [field]: value }),
        ).toString('base64url');
        return parts.length === 3 ? `${parts[0]}.${next}.${parts[2]}` : next;
      };
      for (const bad of [
        altered('at', 'row-000'),
        altered('exp', Date.now() + 99999999),
        altered('b', 'forged'),
        `${cursor.slice(0, -1)}${cursor.endsWith('A') ? 'B' : 'A'}`,
        `v99.${parts[1]}.${parts[2]}`,
        `${cursor}.extra`,
        '%%%',
        'x'.repeat(2049),
        encodeBoundCursor(
          'row-004',
          {
            principalId: caller.principalId,
            tenantId: caller.tenantId,
            queryDigest: 'public',
            consistency: 'LIVE_KEYSET',
          },
          Date.now() + 1000,
        ),
      ])
        await refuses({ ...query, cursor: bad });
    });

    it('expires and does not accept a forged expiry extension', async () => {
      const { start, refuses } = setup();
      const { query, cursor } = await start(mode);
      jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 16 * 60 * 1000);
      await refuses({ ...query, cursor });
    });

    it('permits page-size changes and equivalent implicit/explicit school selectors', async () => {
      const { service, start } = setup();
      const { query, cursor } = await start(mode);
      const next = await service.page(caller, {
        ...query,
        cursor,
        limit: 3,
        school_id: 'school-a',
      });
      expect(next.data.map((row) => row.id)).toEqual([
        'row-004',
        'row-003',
        'row-002',
      ]);
    });

    it('caps direct service requests at 100 and ends the traversal without a cursor', async () => {
      const { service, start } = setup(102);
      const { query } = await start(mode);
      const page = await service.page(caller, { ...query, limit: 1000 });
      expect(page.data).toHaveLength(100);
      expect(page.meta.limit).toBe(100);
      const final = await service.page(caller, {
        ...query,
        cursor: page.meta.nextCursor!,
        limit: 1000,
      });
      expect(final.data).toHaveLength(2);
      expect(final.meta.nextCursor).toBeNull();
    });
  });

  it('rejects cross-mode and cross-snapshot replay before reading audit rows', async () => {
    const { service, start, refuses, clear } = setup();
    const live = await start('LIVE_KEYSET');
    const snap = await start('SNAPSHOT');
    await refuses({ ...snap.query, cursor: live.cursor });
    await refuses({ ...live.query, cursor: snap.cursor });
    const other = await service.createSnapshot(caller, { intent_id: 'other' });
    clear();
    await refuses({
      ...snap.query,
      snapshot_id: other.id,
      cursor: snap.cursor,
    });
  });

  it('rejects a correctly signed payload bound to another endpoint, not just another envelope version', async () => {
    const { refuses } = setup();
    const binding = canonicalAuditSearchBinding(
      caller,
      {},
      { tenantId: 't-1', operator: false, schoolIds: ['school-a'] },
      { tenant_id: 't-1', school_id: 'school-a' },
      'LIVE_KEYSET',
    );
    const cursor = signAuditSearchCursor(
      encodeBoundCursor(
        'row-004',
        {
          ...binding,
          queryDigest: canonicalDigest({ endpoint: 'GET /other' }),
        },
        Date.now() + 1000,
      ),
    );
    await refuses({ cursor, limit: 2 });
  });

  it.each(['LIVE_KEYSET', 'SNAPSHOT'])(
    'keeps the %s operator lane authenticated with a null tenant and a closed predicate',
    async (mode) => {
      const { service, rows, reads, clear, refuses } = setup();
      rows.push(
        ...Array.from({ length: 3 }, () =>
          auditRow({ school_id: null, resource_type: 'Tenant' }),
        ),
      );
      const snap =
        mode === 'SNAPSHOT'
          ? await service.createSnapshot(operator, {
              intent_id: 'operator-snapshot',
            })
          : undefined;
      const query = { limit: 1, ...(snap ? { snapshot_id: snap.id } : {}) };
      const first = await service.page(operator, query);
      expect(first.data).toHaveLength(1);
      expect(first.data[0].resource_type).toBe('Tenant');
      const predicate = reads.mock.calls[0][0]?.where;
      expect(JSON.stringify(predicate)).not.toContain('school_id');
      expect(JSON.stringify(predicate)).not.toContain('tenant_id');
      const next = await service.page(operator, {
        ...query,
        cursor: first.meta.nextCursor!,
      });
      expect(next.data).toHaveLength(1);
      expect(next.data[0].id).not.toBe(first.data[0].id);
      clear();
      await refuses({ ...query, cursor: first.meta.nextCursor! });
    },
  );

  it('refuses /audit-logs cursors in canonical search and canonical cursors in /audit-logs', async () => {
    const { search, start, refuses, reads, counts, clear } = setup();
    const oldPage = await search.search(
      { ...caller, actorId: caller.principalId },
      { limit: 2 },
    );
    clear();
    await refuses({ cursor: oldPage.meta.nextCursor!, limit: 2 });
    const live = await start('LIVE_KEYSET');
    await expect(
      search.search(
        { ...caller, actorId: caller.principalId },
        { after: live.cursor, limit: 2 },
      ),
    ).rejects.toMatchObject({ code: 'PAGE.CURSOR.INVALID' });
    expect(reads).not.toHaveBeenCalled();
    expect(counts).not.toHaveBeenCalled();
  });

  it('continues live traversal after last-returned deletion and newer insertion', async () => {
    const { service, rows, start } = setup();
    const { query, cursor } = await start('LIVE_KEYSET');
    rows.splice(
      rows.findIndex((row) => row.id === 'row-005'),
      1,
    );
    rows.push(auditRow({ id: 'newer', created_at: new Date('2026-01-03') }));
    const next = await service.page(caller, { ...query, cursor });
    expect(next.data.map((row) => row.id)).toEqual(['row-004', 'row-003']);
  });

  it('uses the validated controller DTO and rejects a changed filter with the registered 400', async () => {
    const { controller, start, reads, counts } = setup();
    const { cursor } = await start('LIVE_KEYSET');
    const dto = plainToInstance(TenantIsolationAuditSearchQueryDto, {
      cursor,
      limit: '2',
      action: 'DELETE',
    });
    expect(
      await validate(dto, { whitelist: true, forbidNonWhitelisted: true }),
    ).toEqual([]);
    await expect(
      controller.search(dto, {
        user: { sub: caller.principalId, tenant_id: 't-1' },
        organizationScope: { organizationIds: ['org-a'] },
      }),
    ).rejects.toMatchObject({ code: 'PAGE.CURSOR.INVALID', status: 400 });
    expect(reads).not.toHaveBeenCalled();
    expect(counts).not.toHaveBeenCalled();
    const oversized = plainToInstance(TenantIsolationAuditSearchQueryDto, {
      limit: '101',
    });
    expect((await validate(oversized)).map((e) => e.property)).toContain(
      'limit',
    );
  });
});
