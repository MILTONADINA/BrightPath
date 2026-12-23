import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { requestDigest } from '../auth/principal-capabilities.helper';
import {
  type ProcurementDraftInput,
  REFUSING_PROCUREMENT_APPROVERS,
  validateProcurementDraft,
} from './procurement-governance-contract.helper';
import { ProcurementGovernanceService } from './procurement-governance.service';
import * as store from './procurement-governance-store.helper';
import {
  addGovernedSpend,
  governedInForce,
  governedOrderRows,
  presentGovernedSupplier,
} from './procurement-governance-read.helper';
import { listGovernanceDrafts } from './finance-governance-list.helper';
import {
  listCompletePurchaseOrders,
  listCompleteSuppliers,
} from './procurement-list.helper';
import { FinanceGovernanceService } from './finance-governance.service';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(async () => undefined),
}));
jest.mock('./procurement-governance-store.helper', () => {
  const actual = jest.requireActual<Record<string, unknown>>(
    './procurement-governance-store.helper',
  );
  return Object.fromEntries(
    Object.entries(actual).map(([name, fn]) => [
      name,
      jest.fn(fn as () => unknown),
    ]),
  );
});

const mocked = jest.mocked(store);
const real = jest.requireActual<typeof store>(
  './procurement-governance-store.helper',
);
const SCHOOL = '11111111-1111-4111-8111-111111111111';
const SUPPLIER = '22222222-2222-4222-8222-222222222222';
const wide = { tenantWide: true, organizationIds: [] };
const one = { tenantWide: false, organizationIds: [SCHOOL] };
const drafter = { tenantId: 'tenant-1', userId: 'drafter', scope: one };
const approver = { ...drafter, userId: 'approver' };
const line = { description: 'Chalk', quantity: '2', unit_price: '1.50' };
const order = {
  po_number: 'PO-1',
  supplier_id: SUPPLIER,
  order_date: '2026-12-22',
  lines: [line],
};
const input = (
  over: Partial<ProcurementDraftInput> = {},
): ProcurementDraftInput => ({
  organization_id: SCHOOL,
  kind: 'SUPPLIER',
  event_kind: 'PUBLISH',
  content: { name: 'Acme' },
  intent_id: 'intent-1',
  ...over,
});
const draft = {
  id: 'draft-1',
  organization_id: SCHOOL,
  kind: 'PURCHASE_ORDER' as const,
  record_id: 'record-1',
  event_kind: 'PUBLISH' as const,
  content: order as Prisma.JsonObject,
  currency: 'KES',
  total_amount: '3.00',
  created_by: 'drafter',
  created_at: new Date(),
};
const version = {
  ...draft,
  id: 'version-1',
  version: 1,
  draft_id: 'draft-0',
  supersedes_id: null,
  effective_from: new Date('2020-01-01'),
  drafted_by: 'drafter',
  created_by: 'approver',
};
const publication = {
  intent_id: 'publish-1',
  expected_previous_id: null as string | null,
  reason: 'ok',
};
const db = {
  $queryRaw: jest.fn(),
  $transaction: async (fn: (tx: unknown) => unknown): Promise<unknown> =>
    fn(db),
};
const named = { isNamedApprover: jest.fn(async () => true) };
const service = new ProcurementGovernanceService(db as never, named);
const code = (value: string) => ({ response: { code: value } });
const conflict = code('FINANCE.PROCUREMENT.VERSION_CONFLICT');
const invalid = code('FINANCE.PROCUREMENT.INVALID');
const publish = (over: Partial<typeof publication> = {}, actor = approver) =>
  service.publish(actor, draft.id, { ...publication, ...over });

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  named.isNamedApprover.mockResolvedValue(true);
  mocked.lockProcurementSchool.mockResolvedValue(undefined);
  mocked.findDraftIntent.mockResolvedValue(undefined);
  mocked.findVersionIntent.mockResolvedValue(undefined);
  mocked.draftPublished.mockResolvedValue(false);
  mocked.findDraft.mockResolvedValue(draft);
  mocked.latestVersion.mockResolvedValue(null);
  mocked.insertDraft.mockResolvedValue(draft);
  mocked.insertVersion.mockResolvedValue(version);
  mocked.supplierInForce.mockResolvedValue(true);
  mocked.orderNumberTaken.mockResolvedValue(false);
});

describe('FR-031/FR-032 content', () => {
  it('FR-031-AC-2 keeps only the closed supplier fields', () => {
    const full = {
      name: 'Acme',
      category: 'Books',
      contact_person: 'A Person',
      contact_email: 'a@example.test',
      contact_phone: '+254 700 000000',
      tax_id: 'P05',
    };
    expect(validateProcurementDraft(input({ content: full }))).toEqual({
      content: full,
      currency: null,
    });
    for (const content of [
      null,
      [],
      'Acme',
      {},
      { name: ' ' },
      { name: 'Acme', bank_account: '1' },
      { name: 'Acme', contact_email: 'nope' },
      { name: 7 },
    ])
      expect(() => validateProcurementDraft(input({ content }))).toThrow();
    for (const over of [
      { currency: 'KES' },
      { kind: 'OTHER' as never },
      { event_kind: 'DELETE' as never },
      { event_kind: 'WITHDRAW' as const },
      { event_kind: 'WITHDRAW' as const, content: undefined },
      { event_kind: 'WITHDRAW' as const, record_id: 'r' },
    ])
      expect(() => validateProcurementDraft(input(over))).toThrow();
    expect(
      validateProcurementDraft(
        input({
          event_kind: 'WITHDRAW',
          record_id: 'r',
          content: undefined,
        }),
      ),
    ).toEqual({ content: null, currency: null });
  });

  it('FR-032-AC-1 accepts exact order lines only', () => {
    const check = (content: unknown, currency = 'KES') =>
      validateProcurementDraft(
        input({ kind: 'PURCHASE_ORDER', content, currency }),
      );
    expect(check({ ...order, expected_delivery: '2026-12-30' }).currency).toBe(
      'KES',
    );
    for (const bad of [
      { ...order, lines: [] },
      { ...order, lines: 'x' },
      { ...order, lines: Array(101).fill(line) },
      { ...order, lines: [{ ...line, unit_price: '1.005' }] },
      { ...order, lines: [{ ...line, unit_price: '0' }] },
      { ...order, lines: [{ ...line, quantity: '0' }] },
      {
        ...order,
        lines: [{ ...line, quantity: '999999999', unit_price: '9999999999' }],
      },
      { ...order, order_date: '2026-02-31' },
      { ...order, order_date: '2026-13-01' },
      { ...order, expected_delivery: '2026-12-01' },
      { ...order, supplier_id: 'x' },
      { ...order, total_amount: '1' },
    ])
      expect(() => check(bad)).toThrow();
    expect(() => check(order, 'kes')).toThrow();
  });
});

describe('FR-031/FR-032 drafting and publication', () => {
  it('FR-031-AC-1 refuses by default and never lets the drafter publish', async () => {
    await expect(
      REFUSING_PROCUREMENT_APPROVERS.isNamedApprover(
        SCHOOL,
        'FINANCE_SUPPLIER',
        'approver',
        { tx: db as never, tenantId: 'tenant-1' },
      ),
    ).resolves.toBe(false);
    const required = (reason: string) => ({
      response: {
        code: 'FINANCE.PROCUREMENT.APPROVER_REQUIRED',
        details: { reason, action: 'INVITE_AND_NAME_APPROVER' },
      },
    });
    const unbound = new ProcurementGovernanceService(db as never);
    await expect(
      unbound.publish(approver, draft.id, publication),
    ).rejects.toMatchObject(required('NOT_NAMED_APPROVER'));
    await expect(publish({}, drafter)).rejects.toMatchObject(
      required('OWN_DRAFT'),
    );
    expect(named.isNamedApprover).not.toHaveBeenCalled();
    expect(mocked.insertVersion).not.toHaveBeenCalled();
    await publish();
    expect(named.isNamedApprover).toHaveBeenCalledWith(
      SCHOOL,
      'FINANCE_PURCHASE_ORDER',
      'approver',
      { tx: db, tenantId: 'tenant-1' },
    );
  });

  it('FR-031-AC-6 asks in the publishing transaction before locking the school row', async () => {
    await publish();
    expect(named.isNamedApprover).toHaveBeenCalledWith(
      SCHOOL,
      'FINANCE_PURCHASE_ORDER',
      'approver',
      { tx: db, tenantId: 'tenant-1' },
    );
    expect(named.isNamedApprover.mock.invocationCallOrder[0]).toBeLessThan(
      mocked.lockProcurementSchool.mock.invocationCallOrder[0],
    );
  });

  it('FR-031-AC-3 drafts once per intent and audits the draft', async () => {
    const body = input();
    await service.draft(drafter, body);
    expect(mocked.insertDraft).toHaveBeenCalledWith(
      db,
      expect.objectContaining({
        tenantId: 'tenant-1',
        organizationId: SCHOOL,
        userId: 'drafter',
        content: { name: 'Acme' },
        digest: requestDigest(body),
      }),
    );
    expect(writeAuditWithFact).toHaveBeenCalledWith(db, {
      data: expect.objectContaining({ status: 'success', school_id: SCHOOL }),
    });
    mocked.findDraftIntent.mockResolvedValue({
      ...draft,
      request_digest: requestDigest(body),
    });
    await expect(service.draft(drafter, body)).resolves.toEqual(draft);
    await expect(
      service.draft(drafter, { ...body, content: { name: 'B' } }),
    ).rejects.toMatchObject(conflict);
    expect(mocked.insertDraft).toHaveBeenCalledTimes(1);
    await expect(
      service.draft(drafter, input({ organization_id: 'elsewhere' })),
    ).rejects.toMatchObject(code('OPERATION.NOT_PERMITTED'));
  });

  it('FR-032-AC-3 amends only an existing record, keeping the order number', async () => {
    const amend = (over: Partial<ProcurementDraftInput> = {}) =>
      service.draft(
        drafter,
        input({
          kind: 'PURCHASE_ORDER',
          record_id: 'record-1',
          currency: 'KES',
          content: order,
          ...over,
        }),
      );
    await expect(amend()).rejects.toMatchObject({ status: 404 });
    mocked.latestVersion.mockResolvedValue(version);
    await amend();
    await amend({
      event_kind: 'WITHDRAW',
      content: undefined,
      currency: undefined,
    });
    expect(mocked.insertDraft).toHaveBeenLastCalledWith(
      db,
      expect.objectContaining({
        content: order,
        currency: 'KES',
        recordId: 'record-1',
        eventKind: 'WITHDRAW',
      }),
    );
    await expect(
      amend({ content: { ...order, po_number: 'PO-2' } }),
    ).rejects.toMatchObject(conflict);
    mocked.latestVersion.mockResolvedValue({
      ...version,
      event_kind: 'WITHDRAW',
    });
    await expect(amend()).rejects.toMatchObject(conflict);
    mocked.latestVersion.mockResolvedValue({
      ...version,
      kind: 'SUPPLIER',
      event_kind: 'WITHDRAW',
    });
    await service.draft(drafter, input({ record_id: 'record-1' }));
  });

  it('FR-031-AC-3 publishes the next version once, against the latest one', async () => {
    await publish();
    expect(mocked.insertVersion).toHaveBeenLastCalledWith(
      db,
      expect.objectContaining({ version: 1, supersedesId: null }),
    );
    mocked.latestVersion.mockResolvedValue(version);
    await publish({ expected_previous_id: 'version-1' });
    expect(mocked.insertVersion).toHaveBeenLastCalledWith(
      db,
      expect.objectContaining({ version: 2, supersedesId: 'version-1' }),
    );
    await expect(publish()).rejects.toMatchObject(conflict);
    await expect(
      service.publish(approver, draft.id, {
        ...publication,
        expected_previous_id: 'version-1',
        effective_from: '2000-01-01T00:00:00Z',
      }),
    ).rejects.toMatchObject(invalid);
    await expect(
      service.publish(approver, draft.id, {
        ...publication,
        effective_from: 'never',
      }),
    ).rejects.toMatchObject(invalid);
    await expect(publish({ reason: ' ' })).rejects.toMatchObject(invalid);
    await expect(publish({ reason: 'x'.repeat(501) })).rejects.toMatchObject(
      invalid,
    );
    mocked.latestVersion.mockResolvedValue({
      ...version,
      effective_from: new Date('2999-01-01'),
    });
    await expect(
      publish({ expected_previous_id: 'version-1' }),
    ).resolves.toEqual(version);
    mocked.latestVersion.mockResolvedValue({
      ...version,
      event_kind: 'WITHDRAW',
    });
    await expect(
      publish({ expected_previous_id: 'version-1' }),
    ).rejects.toMatchObject(conflict);
  });

  it('FR-031-AC-3 replays a publication and refuses a changed or reused one', async () => {
    mocked.findVersionIntent.mockResolvedValue({
      ...version,
      request_digest: requestDigest({ ...publication, draft_id: draft.id }),
    });
    await expect(publish()).resolves.toEqual(version);
    await expect(publish({ reason: 'changed' })).rejects.toMatchObject(
      conflict,
    );
    mocked.findVersionIntent.mockResolvedValue(undefined);
    mocked.draftPublished.mockResolvedValue(true);
    await expect(publish()).rejects.toMatchObject(conflict);
    expect(mocked.insertVersion).not.toHaveBeenCalled();
  });

  it('FR-032-AC-2 needs a supplier in force and a free order number', async () => {
    mocked.supplierInForce.mockResolvedValue(false);
    await expect(publish()).rejects.toMatchObject(
      code('FINANCE.PROCUREMENT.SUPPLIER_NOT_IN_FORCE'),
    );
    mocked.supplierInForce.mockResolvedValue(true);
    mocked.orderNumberTaken.mockResolvedValue(true);
    await expect(publish()).rejects.toMatchObject(
      code('FINANCE.PROCUREMENT.ORDER_NUMBER_TAKEN'),
    );
    mocked.findDraft.mockResolvedValue({ ...draft, content: {} });
    await expect(publish()).rejects.toMatchObject(invalid);
    // A cancellation needs neither.
    mocked.findDraft.mockResolvedValue({ ...draft, event_kind: 'WITHDRAW' });
    mocked.latestVersion.mockResolvedValue(version);
    await publish({ expected_previous_id: 'version-1' });
    expect(mocked.insertVersion).toHaveBeenCalledTimes(1);
  });

  it('FR-031 lists one bounded page of pending drafts', async () => {
    const list = jest.spyOn(store, 'pendingDrafts').mockResolvedValue({
      total: 3,
      rows: [draft, draft],
    });
    const page = await service.listDrafts(drafter, { limit: 1 });
    expect(page.meta).toMatchObject({ total: 3, limit: 1, hasMore: true });
    // INV-VERIFY-202: a catalogued list read states its paging mode.
    expect(page).toMatchObject({ pagination: 'LIVE_KEYSET' });
    await service.listDrafts(drafter, {
      limit: 500,
      after: page.meta.nextCursor as string,
    });
    expect(list).toHaveBeenLastCalledWith(
      db,
      'tenant-1',
      one,
      101,
      expect.objectContaining({ id: draft.id, inclusive: true }),
    );
    await service.listDrafts(drafter, {});
    expect(list).toHaveBeenLastCalledWith(db, 'tenant-1', one, 21, null);
  });
});

describe('FR-031/FR-033 statements stay inside tenant and school', () => {
  const statements: Prisma.Sql[] = [];
  let answer: unknown[] = [];
  const spy = {
    $queryRaw: jest.fn(
      async (first: Prisma.Sql | TemplateStringsArray, ...rest: unknown[]) => {
        statements.push(
          Array.isArray(first)
            ? Prisma.sql(first as TemplateStringsArray, ...rest)
            : (first as Prisma.Sql),
        );
        return answer;
      },
    ),
  };
  const raw = spy as never;
  const last = () => statements[statements.length - 1];
  beforeEach(() => {
    statements.length = 0;
    answer = [];
  });

  const insertedDraft = {
    tenantId: 't',
    organizationId: SCHOOL,
    kind: 'SUPPLIER' as const,
    recordId: 'r',
    eventKind: 'PUBLISH',
    content: {},
    currency: null,
    userId: 'u',
    intentId: 'i',
    digest: 'g',
  };
  const insertedVersion = {
    ...insertedDraft,
    draftId: 'd',
    version: 1,
    supersedesId: null,
    effectiveFrom: new Date(),
    reason: 'r',
  };
  const governanceReader = {
    userId: 'u',
    mfaVerified: false,
    impersonated: false,
  };
  // [statement, run it, tenant predicates, school predicates]
  const scoped: Array<[string, () => Promise<unknown>, number, number]> = [
    ['lock', () => real.lockProcurementSchool(raw, 't', SCHOOL), 1, 1],
    ['findDraft', () => real.findDraft(raw, 't', one, 'd'), 1, 1],
    [
      'findDraftIntent',
      () => real.findDraftIntent(raw, 't', SCHOOL, 'u', 'i'),
      1,
      1,
    ],
    [
      'findVersionIntent',
      () => real.findVersionIntent(raw, 't', SCHOOL, 'u', 'i'),
      1,
      1,
    ],
    [
      'latestVersion',
      () => real.latestVersion(raw, 't', SCHOOL, 'SUPPLIER', 'r', new Date()),
      1,
      1,
    ],
    ['draftPublished', () => real.draftPublished(raw, 't', SCHOOL, 'd'), 1, 1],
    ['insertDraft', () => real.insertDraft(raw, insertedDraft), 1, 1],
    ['insertVersion', () => real.insertVersion(raw, insertedVersion), 1, 1],
    [
      'orderNumberTaken',
      () => real.orderNumberTaken(raw, 't', 'PO-1', 'r'),
      2,
      0,
    ],
    [
      'pendingDrafts',
      () => real.pendingDrafts(raw, 't', one, 2, { id: 'c' }),
      3,
      1,
    ],
    [
      'listGovernanceDrafts',
      () => listGovernanceDrafts(raw, 't', one, {}, governanceReader),
      5,
      1,
    ],
    ['governedInForce', () => governedInForce(raw, 't', one, 'SUPPLIER'), 1, 1],
  ];

  it.each(scoped)(
    'predicates tenant and school in %s',
    async (_name, run, tenants, schools) => {
      answer = [{ id: 'x', total: 1 }];
      await run();
      const count = (statement: Prisma.Sql, value: string) =>
        statement.values.filter((entry) => entry === value).length;
      // The last statement is the richest (rows query, with its cursor).
      expect([count(last(), 't'), count(last(), SCHOOL)]).toEqual([
        tenants,
        schools,
      ]);
      for (const statement of statements) {
        expect(count(statement, 't')).toBeGreaterThan(0);
        if (schools) expect(count(statement, SCHOOL)).toBeGreaterThan(0);
      }
    },
  );

  it('refuses a school or draft it cannot see', async () => {
    await expect(
      real.lockProcurementSchool(raw, 't', SCHOOL),
    ).rejects.toMatchObject({ status: 404 });
    await expect(real.findDraft(raw, 't', one, 'd')).rejects.toMatchObject({
      status: 404,
    });
    answer = [{ id: 'x' }];
    expect(await real.draftPublished(raw, 't', SCHOOL, 'd')).toBe(true);
    await real.insertDraft(raw, insertedDraft);
    expect(last().text).not.toContain('total_amount,created_by');
    expect(await real.orderNumberTaken(raw, 't', 'PO-1', 'r')).toBe(true);
  });

  it('answers a supplier from its governed version or the held row', async () => {
    const at = new Date();
    answer = [{ event_kind: 'WITHDRAW' }];
    expect(await real.supplierInForce(raw, 't', SCHOOL, 's', at)).toBe(false);
    answer = [{ event_kind: 'PUBLISH' }];
    expect(await real.supplierInForce(raw, 't', SCHOOL, 's', at)).toBe(true);
    spy.$queryRaw.mockResolvedValueOnce([]);
    spy.$queryRaw.mockResolvedValueOnce([{ id: 's' }]);
    expect(await real.supplierInForce(raw, 't', SCHOOL, 's', at)).toBe(true);
    answer = [];
    expect(await real.supplierInForce(raw, 't', SCHOOL, 's', at)).toBe(false);
  });

  it('pages drafts by a cursor resolved inside the tenant', async () => {
    answer = [{ total: 2 }];
    for (const cursor of [null, { id: 'c' }, { id: 'c', inclusive: true }])
      await real.pendingDrafts(raw, 't', one, 2, cursor as never);
    expect(last().text).toContain('(d.created_at, d.id) <= (SELECT');
    expect(statements[3].text).toContain('(d.created_at, d.id) < (SELECT');
    // count and rows both predicate the tenant and the school.
    expect(statements[0].values).toEqual(['t', SCHOOL, 't']);
    answer = [];
    expect((await real.pendingDrafts(raw, 't', one, 2, null)).total).toBe(0);

    statements.length = 0;
    for (const after of [undefined, 'version3', 'version2']) {
      const cursor =
        after === undefined
          ? undefined
          : Buffer.from(
              JSON.stringify(
                after === 'version3'
                  ? { version: 3, id: 'c', position: 'at' }
                  : { version: 2, id: 'c' },
              ),
            ).toString('base64url');
      await listGovernanceDrafts(
        raw,
        't',
        one,
        { after: cursor, limit: 500 },
        governanceReader,
      );
    }
    expect(
      statements.every(
        (s) => s.values.includes('t') && s.values.includes(SCHOOL),
      ),
    ).toBe(true);
    await listGovernanceDrafts(raw, 't', wide, {}, governanceReader);
    expect(last().values).not.toContain(SCHOOL);
    await expect(
      listGovernanceDrafts(raw, 't', undefined, {}, governanceReader),
    ).rejects.toMatchObject({ status: 403 });
    const governance = new FinanceGovernanceService(spy as never);
    await expect(
      governance.listDrafts('t', one, {}, governanceReader),
    ).resolves.toMatchObject({
      data: [],
      meta: { total: 0 },
    });
  });

  it('FR-033 reads versions in force and refuses an absent scope or an overflow', async () => {
    const at = new Date();
    answer = [{ days: null }];
    expect(await governedInForce(raw, 't', one, 'SUPPLIER', at)).toEqual([]);
    expect(last().values).toEqual(['t', 'SUPPLIER', at, SCHOOL, 10_001]);
    await expect(
      governedInForce(raw, 't', undefined, 'SUPPLIER'),
    ).rejects.toMatchObject({ status: 403 });
    answer = Array(10_001).fill({ record_id: 'r', content: {} });
    await expect(governedInForce(raw, 't', wide, 'SUPPLIER')).rejects.toThrow(
      'read ceiling',
    );
  });

  it('FR-033 merges records in force into the lists, in name order', async () => {
    const supplier = (id: string, name: string) => ({
      id,
      tenant_id: 't',
      name,
    });
    const findSuppliers = jest
      .fn()
      .mockResolvedValue([supplier('b', 'Beta'), supplier('c', 'Gamma')]);
    const governed = (id: string, content: Record<string, unknown>) => ({
      record_id: id,
      organization_id: SCHOOL,
      currency: 'KES',
      total_amount: '3.00',
      content,
    });
    spy.$queryRaw.mockResolvedValueOnce([
      governed('a', { name: 'Alpha' }),
      governed('d', { name: 'Gamma' }),
    ]);
    const prisma = {
      ...spy,
      suppliers: { findMany: findSuppliers },
      purchase_orders: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const listed = await listCompleteSuppliers(prisma as never, 't', one);
    expect(listed.map((row) => row.id)).toEqual(['a', 'b', 'c', 'd']);
    spy.$queryRaw.mockResolvedValueOnce([
      governed('o', {
        po_number: 'PO-1',
        supplier_id: 'b',
        order_date: '2026-12-22',
      }),
    ]);
    const orders = await listCompletePurchaseOrders(prisma as never, 't', one);
    expect(orders[0].suppliers).toEqual({ name: 'Beta' });
    expect(findSuppliers).toHaveBeenLastCalledWith({
      where: {
        id: { in: ['b'] },
        tenant_id: 't',
        organization_id: { in: [SCHOOL] },
      },
      select: { id: true, name: true },
      take: 1,
    });
  });

  it('FR-033 before the migration is applied, none is in force', async () => {
    const missing = new Error(
      'Raw query failed. Code: `42P01`. Message: `relation "public.finance_procurement_versions" does not exist`',
    );
    spy.$queryRaw.mockRejectedValueOnce(missing);
    await expect(governedInForce(raw, 't', one, 'SUPPLIER')).resolves.toEqual(
      [],
    );
    for (const other of [
      new Error('relation "public.suppliers" does not exist'),
      new Error('finance_procurement_versions: connection lost'),
      'not an error',
    ]) {
      spy.$queryRaw.mockRejectedValueOnce(other);
      await expect(governedInForce(raw, 't', one, 'SUPPLIER')).rejects.toBe(
        other,
      );
    }
  });

  it('FR-033 names suppliers from either store and keeps exact text', async () => {
    const orderRow = (supplier: string, delivery?: string) => ({
      record_id: `order-${supplier}`,
      organization_id: SCHOOL,
      currency: 'KES',
      total_amount: '3.00',
      content: {
        po_number: 'PO-1',
        supplier_id: supplier,
        order_date: '2026-12-22',
        ...(delivery ? { expected_delivery: delivery } : {}),
      },
    });
    const names = jest.fn(async () => new Map([['held', 'Held supplier']]));
    expect(await governedOrderRows(raw, 't', wide, names)).toEqual([]);
    spy.$queryRaw.mockResolvedValueOnce([
      orderRow('governed', '2026-12-30'),
      orderRow('held'),
      orderRow('unknown'),
    ]);
    spy.$queryRaw.mockResolvedValueOnce([
      {
        record_id: 'governed',
        organization_id: SCHOOL,
        content: { name: 'Acme' },
      },
    ]);
    const rows = await governedOrderRows(raw, 't', wide, names);
    expect(names).toHaveBeenCalledWith(['held', 'unknown']);
    expect(rows.map((r) => r.suppliers.name)).toEqual([
      'Acme',
      'Held supplier',
      null,
    ]);
    expect(rows[0]).toMatchObject({
      total_amount: '3.00',
      status: 'approved',
      expected_delivery: new Date('2026-12-30T00:00:00Z'),
    });
    expect(rows[1].expected_delivery).toBeNull();
    spy.$queryRaw.mockResolvedValueOnce([orderRow('governed')]);
    spy.$queryRaw.mockResolvedValueOnce([
      {
        record_id: 'governed',
        organization_id: SCHOOL,
        content: { name: 'A' },
      },
    ]);
    names.mockClear();
    await governedOrderRows(raw, 't', wide, names);
    expect(names).not.toHaveBeenCalled();
    expect(
      presentGovernedSupplier('t', {
        record_id: 'r',
        organization_id: SCHOOL,
        currency: null,
        total_amount: null,
        content: { name: 'Acme', category: 'Books' },
      }),
    ).toMatchObject({
      id: 'r',
      name: 'Acme',
      category: 'Books',
      contact_email: null,
      rating: null,
      is_active: true,
    });
  });

  it('FR-033-AC-3 adds this month in exact decimals, per currency', () => {
    const at = (
      day: string,
      currency: string,
      total: string,
    ): Parameters<typeof addGovernedSpend>[1][number] => ({
      record_id: day,
      organization_id: SCHOOL,
      currency,
      total_amount: total,
      content: { order_date: day },
    });
    const held = [{ currency: 'UGX', amount: '90071992547409.91' }];
    const from = new Date('2026-12-01');
    const to = new Date('2027-01-01');
    expect(
      addGovernedSpend(
        held,
        [
          at('2026-12-01', 'UGX', '0.02'),
          at('2026-12-31', 'KES', '3.00'),
          at('2027-01-01', 'KES', '9.00'),
          at('2026-11-30', 'KES', '9.00'),
        ],
        from,
        to,
      ),
    ).toEqual([
      { currency: 'KES', amount: '3.00' },
      { currency: 'UGX', amount: '90071992547409.93' },
    ]);
    expect(addGovernedSpend(held, [], from, to)).toBe(held);
  });
});

describe('FR-031/FR-032 a version dated ahead does not freeze the record', () => {
  const pending = { ...version, effective_from: new Date('2999-01-01') };
  const cancellation = { ...draft, event_kind: 'WITHDRAW' as const };
  const after = (over: Record<string, unknown> = {}) =>
    service.publish(approver, draft.id, {
      ...publication,
      expected_previous_id: 'version-1',
      ...over,
    });

  it('cancels or replaces over an amendment that has not taken effect', async () => {
    mocked.latestVersion.mockResolvedValue(pending);
    mocked.findDraft.mockResolvedValue(cancellation);
    await after();
    mocked.findDraft.mockResolvedValue(draft);
    await after();
    expect(mocked.insertVersion).toHaveBeenCalledTimes(2);
  });

  it('brings a cancellation that has not taken effect forward, never anything else', async () => {
    mocked.latestVersion.mockResolvedValue({
      ...pending,
      event_kind: 'WITHDRAW',
    });
    await expect(after()).rejects.toMatchObject(conflict);
    mocked.findDraft.mockResolvedValue(cancellation);
    await expect(
      after({ effective_from: '3000-01-01T00:00:00Z' }),
    ).rejects.toMatchObject(conflict);
    await after();
    expect(mocked.insertVersion).toHaveBeenCalledTimes(1);
    const amend = (over: Partial<ProcurementDraftInput>) =>
      service.draft(
        drafter,
        input({ kind: 'PURCHASE_ORDER', record_id: 'record-1', ...over }),
      );
    await amend({
      event_kind: 'WITHDRAW',
      content: undefined,
      currency: undefined,
    });
    await expect(
      amend({ content: order, currency: 'KES' }),
    ).rejects.toMatchObject(conflict);
    mocked.latestVersion.mockResolvedValue({
      ...pending,
      event_kind: 'WITHDRAW',
      effective_from: new Date('2000-01-01T00:00:00Z'),
    });
    await expect(
      amend({
        event_kind: 'WITHDRAW',
        content: undefined,
        currency: undefined,
      }),
    ).rejects.toMatchObject(conflict);
  });
});

describe('FR-031 the contract refuses on its own', () => {
  const refused = 'FINANCE.PROCUREMENT.INVALID';
  const purchase = (over: Partial<ProcurementDraftInput>) => () =>
    validateProcurementDraft(
      input({
        kind: 'PURCHASE_ORDER',
        currency: 'KES',
        content: order,
        ...over,
      }),
    );

  it.each<[string, Partial<ProcurementDraftInput>]>([
    ['no content', { content: null }],
    [
      'a fractional quantity',
      { content: { ...order, lines: [{ ...line, quantity: '1.5' }] } },
    ],
    ['an unknown record kind', { kind: 'INVOICE' as never }],
    [
      'a cancellation that names a currency',
      { event_kind: 'WITHDRAW', record_id: 'record-1', content: undefined },
    ],
  ])('refuses %s', (_name, over) => {
    expect(purchase(over)).toThrow(
      expect.objectContaining({ response: { code: refused } }),
    );
  });
});

describe('FR-032 an order is money the finance ledger can hold', () => {
  const orderIn = (currency: string, unit_price: string) => () =>
    validateProcurementDraft(
      input({
        kind: 'PURCHASE_ORDER',
        currency,
        content: { ...order, lines: [{ ...line, unit_price }] },
      }),
    );
  const refusedAs = 'FINANCE.PROCUREMENT.INVALID';

  it.each([
    ['KWD', '1.25'],
    ['BHD', '0.01'],
    ['TND', '1.25'],
    ['LYD', '0.01'],
    ['KWD', '1'],
    ['TND', '1'],
    ['UGX', '0.50'],
    ['RWF', '0.50'],
    ['JPY', '0.50'],
    ['ZZZ', '1'],
  ])('refuses %s %s', (currency, price) => {
    expect(orderIn(currency, price)).toThrow(
      expect.objectContaining({ response: { code: refusedAs } }),
    );
  });

  it.each([
    ['KES', '0.01'],
    ['UGX', '1'],
    ['UGX', '1.00'],
    ['RWF', '5000'],
  ])('accepts %s %s', (currency, price) => {
    expect(orderIn(currency, price)().currency).toBe(currency);
  });
});

describe('FR-032 a lost race and a stale cancellation are refused', () => {
  const rawFailure = (constraint: string) =>
    Object.assign(
      new Error(
        'Raw query failed. Code: `23505`. Message: `duplicate key value ' +
          `violates unique constraint "${constraint}"\``,
      ),
      { code: 'P2010' },
    );

  it('answers a taken order number as taken when the database catches it', async () => {
    mocked.insertVersion.mockRejectedValue(
      rawFailure('finance_procurement_order_number_key'),
    );
    await expect(publish()).rejects.toMatchObject(
      code('FINANCE.PROCUREMENT.ORDER_NUMBER_TAKEN'),
    );
    const other = rawFailure('finance_procurement_versions_draft_id_key');
    mocked.insertVersion.mockRejectedValue(other);
    await expect(publish()).rejects.toBe(other);
  });

  it('refuses a cancellation drafted from a version that was since amended', async () => {
    const after = () => publish({ expected_previous_id: 'version-1' });
    mocked.findDraft.mockResolvedValue({ ...draft, event_kind: 'WITHDRAW' });
    for (const previous of [
      {
        ...version,
        content: {
          ...order,
          lines: [{ ...line, unit_price: '9.00' }],
        } as Prisma.JsonObject,
      },
      { ...version, currency: 'USD' },
    ]) {
      mocked.latestVersion.mockResolvedValue(previous);
      await expect(after()).rejects.toMatchObject(conflict);
    }
    expect(mocked.insertVersion).not.toHaveBeenCalled();
    mocked.latestVersion.mockResolvedValue(version);
    await after();
    expect(mocked.insertVersion).toHaveBeenCalledTimes(1);
  });
});

describe('FR-033 an order keeps the name of a withdrawn supplier', () => {
  it('reads supplier names from the version in force, withdrawn or not', async () => {
    const statements: string[] = [];
    const rows = [
      [
        {
          record_id: 'order-1',
          organization_id: SCHOOL,
          currency: 'KES',
          total_amount: '3.00',
          content: {
            po_number: 'PO-1',
            supplier_id: 'gone',
            order_date: '2026-12-22',
          },
        },
      ],
      [
        {
          record_id: 'gone',
          organization_id: SCHOOL,
          content: { name: 'Withdrawn Ltd' },
        },
      ],
    ];
    const reader = {
      $queryRaw: jest.fn(async (statement: Prisma.Sql) => {
        statements.push(statement.text);
        return rows[statements.length - 1];
      }),
    };
    const listed = await governedOrderRows(
      reader as never,
      't',
      wide,
      async () => new Map(),
    );
    expect(listed[0].suppliers.name).toBe('Withdrawn Ltd');
    expect(statements[0]).toContain("event_kind = 'PUBLISH'");
    expect(statements[1]).not.toContain("event_kind = 'PUBLISH'");
  });
});

describe('FR-031/FR-033 each predicate is in the statement, with its value', () => {
  const statements: string[] = [];
  const at = new Date('2026-12-22T00:00:00.000Z');
  const show = (value: unknown) =>
    value instanceof Date ? value.toISOString() : String(value);
  const spy = {
    $queryRaw: jest.fn(
      async (first: Prisma.Sql | TemplateStringsArray, ...rest: unknown[]) => {
        const sql = Array.isArray(first)
          ? Prisma.sql(first as TemplateStringsArray, ...rest)
          : (first as Prisma.Sql);
        statements.push(
          sql.text
            .replace(/\$(\d+)/g, (_m, n) => `<${show(sql.values[n - 1])}>`)
            .replace(/\s+/g, ' '),
        );
        return [{ id: 'x', total: 1 }];
      },
    ),
  };
  const raw = spy as never;
  const tenant = 'tenant_id = <t>::uuid';
  const school = `organization_id = <${SCHOOL}>::uuid`;
  const inScope = `organization_id IN (<${SCHOOL}>::uuid)`;
  const own = `${tenant} AND ${school}`;
  const cases: Array<[string, () => Promise<unknown>, string[]]> = [
    [
      'the school lock',
      () => real.lockProcurementSchool(raw, 't', SCHOOL),
      [
        `WHERE ${tenant} AND id = <${SCHOOL}>::uuid AND type = 'school' AND is_active AND archived_at IS NULL FOR UPDATE`,
      ],
    ],
    [
      'findDraft',
      () => real.findDraft(raw, 't', one, 'd'),
      [`WHERE ${tenant} AND id = <d>::uuid AND ${inScope}`],
    ],
    [
      'findDraftIntent',
      () => real.findDraftIntent(raw, 't', SCHOOL, 'u', 'i'),
      [`WHERE ${own} AND created_by = <u>::uuid AND intent_id = <i>::uuid`],
    ],
    [
      'findVersionIntent',
      () => real.findVersionIntent(raw, 't', SCHOOL, 'u', 'i'),
      [`WHERE ${own} AND created_by = <u>::uuid AND intent_id = <i>::uuid`],
    ],
    [
      'latestVersion',
      () => real.latestVersion(raw, 't', SCHOOL, 'SUPPLIER', 'r', at),
      [
        `WHERE ${own} AND kind = <SUPPLIER> AND record_id = <r>::uuid AND effective_from <= <${at.toISOString()}> ORDER BY version DESC LIMIT 1`,
      ],
    ],
    [
      'draftPublished',
      () => real.draftPublished(raw, 't', SCHOOL, 'd'),
      [`WHERE ${own} AND draft_id = <d>::uuid`],
    ],
    [
      'orderNumberTaken',
      () => real.orderNumberTaken(raw, 't', 'PO-1', 'r'),
      [
        `FROM public.purchase_orders WHERE ${tenant} AND po_number = <PO-1> UNION ALL`,
        `FROM public.finance_procurement_versions WHERE ${tenant} AND kind = 'PURCHASE_ORDER' AND po_number = <PO-1> AND record_id <> <r>::uuid`,
      ],
    ],
    [
      'pendingDrafts',
      () => real.pendingDrafts(raw, 't', one, 2, { id: 'c' }),
      [
        `WHERE d.tenant_id = <t>::uuid AND d.organization_id IN (<${SCHOOL}>::uuid)`,
        'WHERE v.tenant_id = <t>::uuid AND v.draft_id = d.id',
        'WHERE c.tenant_id = <t>::uuid AND c.id = <c>::uuid',
      ],
    ],
    [
      'governedInForce',
      () => governedInForce(raw, 't', one, 'SUPPLIER', at),
      [
        `WHERE ${tenant} AND kind = <SUPPLIER> AND effective_from <= <${at.toISOString()}> AND ${inScope} ORDER BY record_id, version DESC`,
        "WHERE event_kind = 'PUBLISH'",
      ],
    ],
    [
      'supplierInForce',
      async () => {
        // No governed version: the held row decides.
        spy.$queryRaw.mockResolvedValueOnce([]);
        await real.supplierInForce(raw, 't', SCHOOL, 's', at);
      },
      [
        `FROM public.suppliers WHERE ${own} AND id = <s>::uuid AND is_active IS NOT FALSE`,
      ],
    ],
  ];

  it.each(cases)('%s', async (_name, run, predicates) => {
    statements.length = 0;
    await run();
    const sent = statements.join('\n');
    for (const predicate of predicates) expect(sent).toContain(predicate);
  });

  it('locks the school before drafting and before publishing', async () => {
    await publish();
    await service.draft(drafter, input());
    expect(mocked.lockProcurementSchool.mock.calls).toEqual([
      [db, 'tenant-1', SCHOOL],
      [db, 'tenant-1', SCHOOL],
    ]);
    expect(
      mocked.lockProcurementSchool.mock.invocationCallOrder[0],
    ).toBeLessThan(mocked.latestVersion.mock.invocationCallOrder[0]);
  });
});

describe('FR-031 the governed finance sources carry no escape cast', () => {
  it('uses no double or any cast in governed sources and tests', () => {
    const escape = /\bas\s+(unknown\s+as|any)\b/;
    const offenders = readdirSync(__dirname)
      .filter((name) => /govern|^finance-procurement-governance/.test(name))
      .filter((name) =>
        escape.test(readFileSync(join(__dirname, name), 'utf8')),
      );
    expect(offenders).toEqual([]);
  });
});
