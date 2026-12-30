import type {
  AuditSearchScope,
  AuditSearchService,
} from './audit-search.service';
import {
  AuditSearchSnapshotService,
  type BoundAuditSearchCaller,
} from './audit-search-snapshot.service';
import { UnverifiedAuditIntegritySource } from './audit-integrity-verdict.helper';
import {
  auditRow,
  inMemoryAuditPrisma,
  type AuditRow,
} from './audit-search-fixture.helper';
import { validate } from 'class-validator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AuditSearchQueryDto } from './dto/audit-search-query.dto';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';

const caller: BoundAuditSearchCaller = {
  principalId: 'admin-a',
  tenantId: 't-1',
  operator: false,
  organizationIds: ['org-a'],
};
const scopeA: AuditSearchScope = {
  tenantId: 't-1',
  operator: false,
  schoolIds: ['school-a'],
};

function setup(rows: AuditRow[]) {
  let scope = scopeA;
  const fake = inMemoryAuditPrisma(rows);
  const search = {
    resolveScope: () => Promise.resolve(scope),
  } as unknown as AuditSearchService;
  const service = new AuditSearchSnapshotService(
    fake.prisma,
    search,
    new UnverifiedAuditIntegritySource(),
  );
  return { ...fake, service, setScope: (s: AuditSearchScope) => (scope = s) };
}

const codeOf = (e: unknown) =>
  e instanceof DomainException ? e.code : String(e);

describe('US-37.3 pagination tells the truth about completeness', () => {
  const savedRoot = process.env.ENCRYPTION_KEY;
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'audit-pagination-test-root-0123456789abcdef';
    resetPurposeKeysForTest();
  });
  afterAll(() => {
    if (savedRoot === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = savedRoot;
    resetPurposeKeysForTest();
  });
  it('US-37.3: a snapshot traversal returns exactly its cohort even when rows are inserted between pages', async () => {
    const rows = Array.from({ length: 5 }, () =>
      auditRow({ created_at: new Date(Date.UTC(2026, 0, 1)) }),
    );
    const { service } = setup(rows);
    const snap = await service.createSnapshot(caller, {
      intent_id: '11111111-1111-4111-8111-111111111111',
    });
    expect(snap.cohort_count).toBe(5);
    const first = await service.page(caller, {
      snapshot_id: snap.id,
      limit: 2,
    });
    rows.push(auditRow({ created_at: new Date(Date.now() + 60_000) }));
    const ids = first.data.map((r) => r.id);
    let cursor = first.meta.nextCursor;
    while (cursor) {
      const page = await service.page(caller, {
        snapshot_id: snap.id,
        limit: 2,
        cursor,
      });
      ids.push(...page.data.map((r) => r.id));
      expect(page.meta.cohort).toMatchObject({
        total: 5,
        snapshot_id: snap.id,
      });
      cursor = page.meta.nextCursor;
    }
    expect(new Set(ids).size).toBe(5);
    expect(first.meta.complete_cohort).toBe(true);
  });

  it('US-37.3: deleting a row of the cohort mid-traversal is a typed restart, never a different cohort', async () => {
    const rows = Array.from({ length: 4 }, () =>
      auditRow({ created_at: new Date(Date.UTC(2026, 0, 1)) }),
    );
    const { service } = setup(rows);
    const snap = await service.createSnapshot(caller, {
      intent_id: '22222222-2222-4222-8222-222222222222',
    });
    const first = await service.page(caller, {
      snapshot_id: snap.id,
      limit: 2,
    });
    rows.splice(3, 1);
    const err = await service
      .page(caller, {
        snapshot_id: snap.id,
        limit: 2,
        cursor: first.meta.nextCursor!,
      })
      .catch((e: unknown) => e);
    expect(codeOf(err)).toBe(ErrorCode.PAGE_SNAPSHOT_EXPIRED);
  });

  it('US-37.3: an authority change between pages is a typed restart with no rows', async () => {
    const rows = Array.from({ length: 3 }, () => auditRow({}));
    const { service, setScope } = setup(rows);
    const snap = await service.createSnapshot(caller, {
      intent_id: '33333333-3333-4333-8333-333333333333',
    });
    setScope({ ...scopeA, schoolIds: ['school-a', 'school-b'] });
    const err = await service
      .page(caller, { snapshot_id: snap.id })
      .catch((e: unknown) => e);
    expect(codeOf(err)).toBe(ErrorCode.PAGE_SNAPSHOT_EXPIRED);
  });

  it('US-37.3: another principal cannot open the snapshot (404) or reuse its cursor (CURSOR_INVALID)', async () => {
    const rows = Array.from({ length: 3 }, () => auditRow({}));
    const { service } = setup(rows);
    const snap = await service.createSnapshot(caller, {
      intent_id: '44444444-4444-4444-8444-444444444444',
    });
    const first = await service.page(caller, {
      snapshot_id: snap.id,
      limit: 1,
    });
    const other = { ...caller, principalId: 'admin-b' };
    expect(
      codeOf(
        await service
          .page(other, { snapshot_id: snap.id })
          .catch((e: unknown) => e),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      codeOf(
        await service
          .page(other, { limit: 1, cursor: first.meta.nextCursor! })
          .catch((e: unknown) => e),
      ),
    ).toBe(ErrorCode.PAGE_CURSOR_INVALID);
  });

  it('US-37.3: snapshot creation is idempotent by intent and refuses the same intent with other filters', async () => {
    const { service, snapshots } = setup([auditRow({})]);
    const intent = '55555555-5555-4555-8555-555555555555';
    const a = await service.createSnapshot(caller, { intent_id: intent });
    const b = await service.createSnapshot(caller, { intent_id: intent });
    expect(b).toEqual(a);
    expect(snapshots).toHaveLength(1);
    await expect(
      service.createSnapshot(caller, { intent_id: intent, action: 'DELETE' }),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('INV-TENANCY-001: the prior-intent lookup is scoped to the caller tenant and a cross-scope reuse is the typed intent conflict', async () => {
    const { service, snapshots, setScope, prisma } = setup([auditRow({})]);
    const intent = '66666666-6666-4666-8666-666666666666';
    await service.createSnapshot(caller, { intent_id: intent });
    const findUnique = jest.spyOn(prisma.audit_search_snapshots, 'findUnique');
    // The same principal now resolves to another tenant: the prior row of
    // tenant t-1 must stay invisible, and the global unique key is mapped to
    // the intent-reuse conflict rather than a raw P2002.
    setScope({ tenantId: 't-2', operator: false, schoolIds: ['school-a'] });
    await expect(
      service.createSnapshot(caller, { intent_id: intent }),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(findUnique).toHaveBeenCalledWith({
      where: {
        principal_id_intent_id: { principal_id: 'admin-a', intent_id: intent },
        tenant_id: 't-2',
      },
    });
    expect(await findUnique.mock.results[0].value).toBeNull();
    expect(snapshots).toHaveLength(1);
    expect(snapshots[0].tenant_id).toBe('t-1');
  });

  it('US-37.3: a live traversal is duplicate-free but is not accepted as a complete cohort', async () => {
    const rows = Array.from({ length: 4 }, () => auditRow({}));
    const { service } = setup(rows);
    const first = await service.page(caller, { limit: 2 });
    rows.push(auditRow({}));
    const second = await service.page(caller, {
      limit: 2,
      cursor: first.meta.nextCursor!,
    });
    const ids = [...first.data, ...second.data].map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(first.meta.complete_cohort).toBe(false);
    expect(second.meta.complete_cohort).toBe(false);
  });

  it('BP-PAGE-COMPLETENESS-001 declares LIVE_KEYSET or SNAPSHOT per page, caps a page at 100 and refuses an unbound or offset request', async () => {
    const rows = Array.from({ length: 150 }, () => auditRow({}));
    const { service } = setup(rows);

    const live = await service.page(caller, { limit: 500 });
    expect(live.meta.consistency).toBe('LIVE_KEYSET');
    expect(live.meta.limit).toBe(100);
    expect(live.data).toHaveLength(100);
    expect(live.meta.complete_cohort).toBe(false);

    const snapshot = await service.createSnapshot(caller, {
      intent_id: '99999999-9999-4999-8999-999999999999',
    });
    const snapshotPage = await service.page(caller, {
      snapshot_id: snapshot.id,
      limit: 500,
    });
    expect(snapshotPage.meta.consistency).toBe('SNAPSHOT');
    expect(snapshotPage.meta.limit).toBe(100);

    // The cursor is bound to the principal, tenant and exact query: another
    // query, another principal or an expired/foreign cursor is a typed error.
    const otherQuery = await service
      .page(caller, {
        limit: 10,
        cursor: live.meta.nextCursor!,
        action: 'DELETE',
      })
      .catch((e: unknown) => e);
    expect(codeOf(otherQuery)).toBe(ErrorCode.PAGE_CURSOR_INVALID);
    const otherPrincipal = await service
      .page(
        { ...caller, principalId: 'admin-b' },
        { limit: 10, cursor: live.meta.nextCursor! },
      )
      .catch((e: unknown) => e);
    expect(codeOf(otherPrincipal)).toBe(ErrorCode.PAGE_CURSOR_INVALID);

    // An expired cursor is a typed error too, never a continuation.
    const realNow = Date.now();
    const nowSpy = jest
      .spyOn(Date, 'now')
      .mockReturnValue(realNow + 16 * 60 * 1000);
    const expired = await service
      .page(caller, { limit: 10, cursor: live.meta.nextCursor! })
      .catch((e: unknown) => e);
    nowSpy.mockRestore();
    expect(codeOf(expired)).toBe(ErrorCode.PAGE_CURSOR_INVALID);

    // Offset paging does not exist on this list: the DTO refuses it outright.
    const offsetRequest = Object.assign(new AuditSearchQueryDto(), {
      page: 2,
      offset: 25,
    });
    const errors = await validate(offsetRequest, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((error) => error.property).sort()).toEqual([
      'offset',
      'page',
    ]);
  });

  it('BP-PAGE-COMPLETENESS-001 binds a complete cohort to one authorized snapshot, counts no unauthorized row and restarts on drift', async () => {
    const rows = [
      ...Array.from({ length: 3 }, () =>
        auditRow({ tenant_id: 't-1', school_id: 'school-a' }),
      ),
      ...Array.from({ length: 2 }, () =>
        auditRow({ tenant_id: 't-1', school_id: 'school-b' }),
      ),
    ];
    const { service, setScope } = setup(rows);

    const snapshot = await service.createSnapshot(caller, {
      intent_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    });
    // The cohort count covers only this caller's authorized rows.
    expect(snapshot.cohort_count).toBe(3);

    const first = await service.page(caller, {
      snapshot_id: snapshot.id,
      limit: 2,
    });
    const second = await service.page(caller, {
      snapshot_id: snapshot.id,
      limit: 2,
      cursor: first.meta.nextCursor!,
    });
    const ids = [...first.data, ...second.data].map((row) => row.id);
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
    for (const page of [first, second]) {
      expect(page.meta.cohort).toMatchObject({
        total: 3,
        snapshot_id: snapshot.id,
      });
      expect(page.meta.complete_cohort).toBe(true);
    }

    // Another principal cannot open the snapshot at all.
    const foreignOpen = await service
      .page({ ...caller, principalId: 'admin-b' }, { snapshot_id: snapshot.id })
      .catch((e: unknown) => e);
    expect(codeOf(foreignOpen)).toBe(ErrorCode.RESOURCE_NOT_FOUND);

    // A changed authority scope is a typed restart, never the old cohort.
    setScope({ ...scopeA, schoolIds: ['school-b'] });
    const rescoped = await service
      .page(caller, { snapshot_id: snapshot.id, limit: 2 })
      .catch((e: unknown) => e);
    expect(codeOf(rescoped)).toBe(ErrorCode.PAGE_SNAPSHOT_EXPIRED);
    setScope(scopeA);

    // A live page states no cohort total at all, so an unauthorized count is
    // never shown to it.
    const live = await service.page(caller, { limit: 2 });
    expect(live.meta.cohort).toBeUndefined();
    expect(live.meta.complete_cohort).toBe(false);

    // Drift inside the cohort is a typed restart, never a smaller cohort
    // presented as complete.
    const authorizedIndex = rows.findIndex(
      (row) => row.school_id === 'school-a',
    );
    rows.splice(authorizedIndex, 1);
    const drift = await service
      .page(caller, {
        snapshot_id: snapshot.id,
        limit: 2,
        cursor: first.meta.nextCursor!,
      })
      .catch((e: unknown) => e);
    expect(codeOf(drift)).toBe(ErrorCode.PAGE_SNAPSHOT_EXPIRED);
  });
});
