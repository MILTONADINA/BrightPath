import { ForbiddenException } from '@nestjs/common';
import { AuditService } from './audit.service';
import {
  AuditSearchService,
  type AuditSearchCaller,
} from './audit-search.service';
import { AuditSearchQueryDto } from './dto/audit-search-query.dto';
import { auditRow, inMemoryAuditPrisma } from './audit-search-fixture.helper';
import { encodeCreatedAtCursor } from '../common/keyset-pagination.helper';
import { encodeListCursor } from '../common/bound-list-cursor.helper';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';
import { schoolAuditSearchBinding } from './audit-search-bound-cursor.helper';

const caller: AuditSearchCaller = {
  tenantId: 't-1',
  actorId: 'admin-a',
  operator: false,
  organizationIds: ['org-a'],
};
const operator: AuditSearchCaller = {
  tenantId: null,
  operator: true,
  organizationIds: [],
};
const query = (over: Partial<AuditSearchQueryDto> = {}) =>
  Object.assign(new AuditSearchQueryDto(), { limit: 2 }, over);

function setup() {
  const rows = [
    ...['01', '09', '03', '07', '05', '02', '06'].map((id) =>
      auditRow({
        id: `row-${id}`,
        created_at: new Date('2026-01-02T00:00:00Z'),
      }),
    ),
    auditRow({ tenant_id: 't-2', school_id: 'school-c' }),
    auditRow({ school_id: 'school-b' }),
    auditRow({ school_id: null, resource_type: 'Tenant' }),
    auditRow({ tenant_id: 't-2', school_id: null, resource_type: 'Tenant' }),
  ];
  const fake = inMemoryAuditPrisma(rows, [
    { id: 'school-a', tenant_id: 't-1', organization_id: 'org-a' },
    { id: 'school-b', tenant_id: 't-1', organization_id: 'org-b' },
    { id: 'school-c', tenant_id: 't-2', organization_id: 'org-c' },
  ]);
  const audit = new AuditService(fake.prisma);
  const service = new AuditSearchService(fake.prisma, audit);
  const reads = jest.spyOn(fake.prisma.audit_logs, 'findMany');
  const counts = jest.spyOn(fake.prisma.audit_logs, 'count');
  const scopes = jest.spyOn(fake.prisma.schools, 'findMany');
  const denial = jest.spyOn(audit, 'logAwait').mockResolvedValue(undefined);
  const clearReads = () => {
    reads.mockClear();
    counts.mockClear();
  };
  async function continuation(q = query()) {
    const page = await service.search(caller, q);
    expect(page.meta.hasMore).toBe(true);
    expect(page.meta.nextCursor).toEqual(expect.any(String));
    clearReads();
    return page.meta.nextCursor!;
  }
  return {
    rows,
    service,
    reads,
    counts,
    scopes,
    denial,
    clearReads,
    continuation,
  };
}

describe('G4.2 school audit-search authenticated continuation', () => {
  const savedRoot = process.env.ENCRYPTION_KEY;
  beforeEach(() => {
    process.env.ENCRYPTION_KEY = 'p16-school-audit-test-root-0123456789abcdef';
    resetPurposeKeysForTest();
  });
  afterEach(() => {
    if (savedRoot === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = savedRoot;
    resetPurposeKeysForTest();
    jest.restoreAllMocks();
  });

  it('traverses four tied-key pages exactly once using the first unseen row and database ordering', async () => {
    const { service, reads, counts } = setup();
    const seen: string[] = [];
    let after: string | undefined;
    do {
      const page = await service.search(caller, query({ after }));
      expect(page.meta.total).toBe(7);
      expect(page.meta.limit).toBe(2);
      for (const row of page.data) {
        expect(row).toMatchObject({ tenant_id: 't-1', school_id: 'school-a' });
        expect(row).not.toHaveProperty('changes');
        seen.push(row.id);
      }
      after = page.meta.nextCursor ?? undefined;
    } while (after);
    expect(seen).toEqual([
      'row-09',
      'row-07',
      'row-06',
      'row-05',
      'row-03',
      'row-02',
      'row-01',
    ]);
    expect(new Set(seen).size).toBe(7);
    expect(reads).toHaveBeenCalledTimes(4);
    expect(counts).toHaveBeenCalledTimes(4);
    for (const [args] of reads.mock.calls) {
      expect(args).toMatchObject({
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: 3,
        where: { tenant_id: 't-1', school_id: 'school-a' },
      });
    }
    expect(reads.mock.calls[1][0]).toMatchObject({
      cursor: { id: 'row-06' },
      skip: 0,
    });
  });

  it('survives deletion of the last returned row and a newer insert without moving the boundary', async () => {
    const { service, rows, reads, continuation } = setup();
    const after = await continuation();
    rows.splice(
      rows.findIndex((row) => row.id === 'row-07'),
      1,
    );
    rows.push(auditRow({ id: 'newer', created_at: new Date('2026-01-03') }));
    const next = await service.search(caller, query({ after, limit: 3 }));
    expect(next.data.map((row) => row.id)).toEqual([
      'row-06',
      'row-05',
      'row-03',
    ]);
    expect(reads.mock.calls[0][0]).toMatchObject({
      cursor: { id: 'row-06' },
      skip: 0,
    });
  });

  it('binds the resolved school, not whether its single-school selector was explicit', async () => {
    const { service, continuation } = setup();
    const after = await continuation();
    const next = await service.search(
      caller,
      query({ after, school_id: 'school-a' }),
    );
    expect(next.data.map((row) => row.id)).toEqual(['row-06', 'row-05']);
  });

  it.each([
    ['actor_id', { actor_id: 'other-actor' }],
    ['action', { action: 'DELETE' }],
    ['entity_type', { entity_type: 'Grade' }],
    ['entity_id', { entity_id: 'other-entity' }],
    ['created_from', { created_from: '2026-01-01T00:00:00Z' }],
    ['created_to', { created_to: '2026-02-01T00:00:00Z' }],
    [
      'tenant_id selector (even though school authorization ignores it)',
      { tenant_id: 't-2' },
    ],
  ])(
    'refuses changed %s before audit-row reads AND counts',
    async (_name, over) => {
      const { service, reads, counts, continuation } = setup();
      const after = await continuation();
      await expect(
        service.search(caller, query({ after, ...over })),
      ).rejects.toMatchObject({
        code: 'PAGE.CURSOR.INVALID',
      });
      expect(reads).not.toHaveBeenCalled();
      expect(counts).not.toHaveBeenCalled();
    },
  );

  it('refuses removal of a previously supplied filter before reads and counts', async () => {
    const { service, reads, counts, continuation } = setup();
    const after = await continuation(query({ action: 'UPDATE' }));
    await expect(
      service.search(caller, query({ after })),
    ).rejects.toMatchObject({ code: 'PAGE.CURSOR.INVALID' });
    expect(reads).not.toHaveBeenCalled();
    expect(counts).not.toHaveBeenCalled();
  });

  it.each([
    [
      'authorized sibling school',
      { ...caller, organizationIds: ['org-a', 'org-b'] },
      { school_id: 'school-b' },
    ],
    [
      'newly resolved sole school',
      { ...caller, organizationIds: ['org-b'] },
      {},
    ],
    ['tenant', { ...caller, tenantId: 't-2', organizationIds: ['org-c'] }, {}],
    ['principal', { ...caller, actorId: 'admin-b' }, {}],
  ])(
    'refuses changed %s before reads and counts',
    async (_name, current, over) => {
      const { service, reads, counts, continuation } = setup();
      const after = await continuation();
      await expect(
        service.search(current, query({ after, ...over })),
      ).rejects.toMatchObject({ code: 'PAGE.CURSOR.INVALID' });
      expect(reads).not.toHaveBeenCalled();
      expect(counts).not.toHaveBeenCalled();
    },
  );

  it('rechecks current role scope even with an authentic continuation', async () => {
    const { service, reads, counts, scopes, denial, continuation } = setup();
    const after = await continuation();
    await expect(
      service.search(
        { ...caller, organizationIds: ['org-b'] },
        query({ after, school_id: 'school-a' }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(scopes).toHaveBeenCalledTimes(2);
    expect(reads).not.toHaveBeenCalled();
    expect(counts).not.toHaveBeenCalled();
    expect(denial).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: { denied: true, reason: 'AUDIT_SEARCH_SCOPE_DENIED' },
      }),
    );
  });

  it('refuses payload/MAC tampering, unsigned legacy, malformed and oversized continuations before reads and counts', async () => {
    const { service, reads, counts, continuation } = setup();
    const after = await continuation();
    const [, payload, tag] = after.split('.');
    for (const bad of [
      `c1.${Buffer.from(JSON.stringify({ k: 'foreign-row' })).toString('base64url')}.${tag}`,
      `c1.${payload}.${tag?.startsWith('A') ? 'B' : 'A'}${tag?.slice(1)}`,
      `c2.${payload}.${tag}`,
      `${after}.extra`,
      encodeCreatedAtCursor({ id: 'row-06', created_at: new Date() }),
      Buffer.from(
        JSON.stringify({ version: 3, id: 'row-06', position: 'at' }),
      ).toString('base64url'),
      '%%%',
      'x'.repeat(2049),
    ]) {
      await expect(
        service.search(caller, query({ after: bad })),
      ).rejects.toMatchObject({ code: 'PAGE.CURSOR.INVALID' });
      expect(reads).not.toHaveBeenCalled();
      expect(counts).not.toHaveBeenCalled();
    }
  });

  it('rejects a valid MAC for another endpoint before reads and counts', async () => {
    const { service, reads, counts, continuation } = setup();
    const original = await continuation();
    const [, payload] = original.split('.');
    const after = encodeListCursor('row-06', {
      ...schoolAuditSearchBinding(caller, query(), {
        tenant_id: 't-1',
        school_id: 'school-a',
      }),
      endpoint: 'GET /finance/fee-items',
    });
    expect(after.split('.')[1]).toBe(payload);
    await expect(
      service.search(caller, query({ after })),
    ).rejects.toMatchObject({ code: 'PAGE.CURSOR.INVALID' });
    expect(reads).not.toHaveBeenCalled();
    expect(counts).not.toHaveBeenCalled();
  });

  it('keeps the null-tenant operator lane separate and rejects reuse in either direction', async () => {
    const { service, reads, counts, clearReads, continuation } = setup();
    const schoolCursor = await continuation();
    await expect(
      service.search(operator, query({ after: schoolCursor })),
    ).rejects.toThrow();
    expect(reads).not.toHaveBeenCalled();
    expect(counts).not.toHaveBeenCalled();
    const op = await service.search(operator, query({ limit: 1 }));
    expect(op.data).toHaveLength(1);
    expect(reads.mock.calls[0][0]?.where).not.toHaveProperty('tenant_id');
    expect(reads.mock.calls[0][0]?.where).not.toHaveProperty('school_id');
    clearReads();
    await expect(
      service.search(caller, query({ after: op.meta.nextCursor! })),
    ).rejects.toMatchObject({ code: 'PAGE.CURSOR.INVALID' });
    expect(reads).not.toHaveBeenCalled();
    expect(counts).not.toHaveBeenCalled();
    const last = await service.search(
      operator,
      query({ after: op.meta.nextCursor!, limit: 1 }),
    );
    expect(last.meta.hasMore).toBe(false);
    expect(last.meta.nextCursor).toBeNull();
    expect(last.data[0].id).not.toBe(op.data[0].id);
  });

  it.each(['tenant', 'school', 'order', 'position'] as const)(
    'authenticates the %s binding independently of every other field',
    async (field) => {
      const { service, reads, counts } = setup();
      const binding = schoolAuditSearchBinding(caller, query(), {
        tenant_id: 't-1',
        school_id: 'school-a',
      });
      if (field === 'tenant') binding.tenantId = 't-2';
      if (field === 'school') binding.schoolIds = ['school-b'];
      if (field === 'order') {
        binding.filter = {
          ...binding.filter,
          order: ['created_at:asc', 'id:asc'],
        };
      }
      if (field === 'position') {
        binding.filter = {
          ...binding.filter,
          position: 'last-returned:exclusive',
        };
      }
      const after = encodeListCursor('row-06', binding);
      await expect(
        service.search(caller, query({ after })),
      ).rejects.toMatchObject({
        code: 'PAGE.CURSOR.INVALID',
      });
      expect(reads).not.toHaveBeenCalled();
      expect(counts).not.toHaveBeenCalled();
    },
  );
});
