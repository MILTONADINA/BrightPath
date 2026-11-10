import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  approverRolesFromSettings,
  DEFAULT_FINANCE_APPROVER_ROLES,
} from './invoice-correction.helper';
import { InvoiceCorrectionService } from './invoice-correction.service';
import { createFakeDb } from './fee-invoice-fake-db.spec-helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG_A = '55555555-5555-4555-8555-555555555555';
const ORG_B = '88888888-8888-4888-8888-888888888888';
const PREPARER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const BURSAR = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const DEPUTY = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const INV_A = '91919191-9191-4919-8919-919191919191';
const INV_B = '93939393-9393-4939-8939-939393939393';

const money = (value: unknown) =>
  new Prisma.Decimal(value as Prisma.Decimal.Value).toFixed(2);

const schoolA = { tenantWide: false, organizationIds: [ORG_A] };
const tenantWide = { tenantWide: true, organizationIds: [] as string[] };

function seed() {
  return createFakeDb({
    tenants: [{ id: TENANT, timezone: 'UTC' }],
    organizations: [
      { id: ORG_A, tenant_id: TENANT, settings: {} },
      {
        id: ORG_B,
        tenant_id: TENANT,
        settings: { finance_approver_roles: ['deputy'] },
      },
    ],
    user_roles: [
      {
        user_id: PREPARER,
        tenant_id: TENANT,
        organization_id: ORG_A,
        role: 'clerk',
      },
      {
        user_id: BURSAR,
        tenant_id: TENANT,
        organization_id: ORG_A,
        role: 'bursar',
      },
      {
        user_id: DEPUTY,
        tenant_id: TENANT,
        organization_id: ORG_B,
        role: 'deputy',
      },
    ],
    invoices: [
      {
        id: INV_A,
        tenant_id: TENANT,
        total_amount: '1000.10',
        amount_paid: '0.00',
        balance: '1000.10',
        status: 'pending',
        currency: 'KES',
        organization_id: ORG_A,
        deleted_at: null,
      },
      {
        id: INV_B,
        tenant_id: TENANT,
        total_amount: '500.00',
        amount_paid: '0.00',
        balance: '500.00',
        status: 'pending',
        currency: 'KES',
        organization_id: ORG_B,
        deleted_at: null,
      },
    ],
  });
}

function serviceFor(db: ReturnType<typeof createFakeDb>) {
  return new InvoiceCorrectionService(db.client as PrismaService);
}

const body = (amount: string, base: string, reason = 'Fee charged twice') => ({
  amount,
  currency: 'KES',
  base_balance: base,
  reason,
});

describe('invoice correction request (BP-FIN-CORRECTION-001)', () => {
  it('records one requested row bound to the base balance, with an audit row, and replays the same key', async () => {
    const db = seed();
    const service = serviceFor(db);
    const first = await service.request(
      PREPARER,
      INV_A,
      body('150.00', '1000.10'),
      'corr-key-000001',
      schoolA,
      TENANT,
    );
    expect(first).toMatchObject({
      status: 'requested',
      requested_by: PREPARER,
      base_balance: expect.anything(),
    });
    const again = await service.request(
      PREPARER,
      INV_A,
      body('150.00', '1000.10'),
      'corr-key-000001',
      schoolA,
      TENANT,
    );
    expect(again.id).toBe(first.id);
    expect(db.tables.invoice_corrections).toHaveLength(1);
    expect(
      db.tables.audit_logs.filter(
        (a) => a.resource_type === 'InvoiceCorrection',
      ),
    ).toHaveLength(1);
  });

  it('refuses a reused key with a different body', async () => {
    const db = seed();
    const service = serviceFor(db);
    await service.request(
      PREPARER,
      INV_A,
      body('150.00', '1000.10'),
      'corr-key-000002',
      schoolA,
      TENANT,
    );
    await expect(
      service.request(
        PREPARER,
        INV_A,
        body('160.00', '1000.10'),
        'corr-key-000002',
        schoolA,
        TENANT,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('refuses a stale base, a wrong currency, an amount above the balance, and an out-of-school invoice', async () => {
    const db = seed();
    const service = serviceFor(db);
    await expect(
      service.request(
        PREPARER,
        INV_A,
        body('150.00', '999.00'),
        'corr-key-000003',
        schoolA,
        TENANT,
      ),
    ).rejects.toThrow(ConflictException);
    await expect(
      service.request(
        PREPARER,
        INV_A,
        { ...body('150.00', '1000.10'), currency: 'USD' },
        'corr-key-000004',
        schoolA,
        TENANT,
      ),
    ).rejects.toThrow(ConflictException);
    await expect(
      service.request(
        PREPARER,
        INV_A,
        body('1000.20', '1000.10'),
        'corr-key-000005',
        schoolA,
        TENANT,
      ),
    ).rejects.toThrow(ConflictException);
    await expect(
      service.request(
        PREPARER,
        INV_B,
        body('10.00', '500.00'),
        'corr-key-000006',
        schoolA,
        TENANT,
      ),
    ).rejects.toThrow(NotFoundException);
    expect(db.tables.invoice_corrections).toHaveLength(0);
  });
});

describe('invoice correction approval (BP-FIN-CORRECTION-001)', () => {
  async function requested(
    db: ReturnType<typeof createFakeDb>,
    amount: string,
    key: string,
  ) {
    const service = serviceFor(db);
    return service.request(
      PREPARER,
      INV_A,
      body(amount, '1000.10'),
      key,
      schoolA,
      TENANT,
    );
  }

  it('refuses approval by the preparer, even when the preparer holds no approver role', async () => {
    const db = seed();
    const row = await requested(db, '150.00', 'corr-key-000010');
    await expect(
      serviceFor(db).approve(PREPARER, row.id, {}, schoolA, TENANT),
    ).rejects.toThrow(ForbiddenException);
  });

  it('refuses approval by a preparer who also holds an approver role, and applies nothing', async () => {
    const db = seed();
    const service = serviceFor(db);
    // BURSAR holds an approver role at ORG_A, so only the preparer check can refuse this.
    const row = await service.request(
      BURSAR,
      INV_A,
      body('150.00', '1000.10'),
      'corr-key-000019',
      schoolA,
      TENANT,
    );

    const error = await service
      .approve(BURSAR, row.id, {}, schoolA, TENANT)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ForbiddenException);
    expect((error as ForbiddenException).message).toContain(
      'must differ from its preparer',
    );
    expect(
      db.tables.invoice_corrections.find((c) => c.id === row.id)?.status,
    ).toBe('requested');
    expect(money(db.tables.invoices.find((i) => i.id === INV_A)?.balance)).toBe(
      '1000.10',
    );
  });

  it('refuses approval by a school member who holds no configured approver role', async () => {
    const db = seed();
    db.tables.user_roles.push({
      user_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      tenant_id: TENANT,
      organization_id: ORG_A,
      role: 'teacher',
    });
    const row = await requested(db, '150.00', 'corr-key-000011');
    await expect(
      serviceFor(db).approve(
        'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        row.id,
        {},
        schoolA,
        TENANT,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('applies by a bursar: the balance drops by the amount, the status stays, and the audit row is written', async () => {
    const db = seed();
    const row = await requested(db, '150.00', 'corr-key-000012');
    const applied = await serviceFor(db).approve(
      BURSAR,
      row.id,
      { note: 'checked' },
      schoolA,
      TENANT,
    );
    expect(applied).toMatchObject({
      status: 'applied',
      decided_by: BURSAR,
      decision_note: 'checked',
    });
    const invoice = db.tables.invoices.find((i) => i.id === INV_A);
    expect(money(invoice?.balance)).toBe('850.10');
    expect(invoice?.status).toBe('pending');
    expect(
      db.tables.audit_logs.some(
        (a) => a.resource_type === 'InvoiceCorrection' && a.action === 'UPDATE',
      ),
    ).toBe(true);
  });

  it('marks the invoice paid when a correction clears the whole balance', async () => {
    const db = seed();
    const row = await requested(db, '1000.10', 'corr-key-000013');
    await serviceFor(db).approve(BURSAR, row.id, {}, schoolA, TENANT);
    const invoice = db.tables.invoices.find((i) => i.id === INV_A);
    expect(money(invoice?.balance)).toBe('0.00');
    expect(invoice?.status).toBe('paid');
  });

  it('replays the same approver without a second effect', async () => {
    const db = seed();
    const row = await requested(db, '150.00', 'corr-key-000014');
    const service = serviceFor(db);
    await service.approve(BURSAR, row.id, {}, schoolA, TENANT);
    const replay = await service.approve(BURSAR, row.id, {}, schoolA, TENANT);
    expect(replay).toMatchObject({ status: 'applied', decided_by: BURSAR });
    expect(money(db.tables.invoices.find((i) => i.id === INV_A)?.balance)).toBe(
      '850.10',
    );
  });

  it.each(['cancelled', 'refunded'])(
    'refuses approval once the invoice became %s after the request, even for the full balance',
    async (closedStatus) => {
      const db = seed();
      const row = await requested(db, '1000.10', 'corr-key-000021');
      // The void and refund writers change status and leave balance as it was.
      db.tables.invoices.find((i) => i.id === INV_A)!.status = closedStatus;

      await expect(
        serviceFor(db).approve(BURSAR, row.id, {}, schoolA, TENANT),
      ).rejects.toThrow(ConflictException);

      const invoice = db.tables.invoices.find((i) => i.id === INV_A);
      expect(invoice?.status).toBe(closedStatus);
      expect(money(invoice?.balance)).toBe('1000.10');
      expect(
        db.tables.invoice_corrections.find((c) => c.id === row.id)?.status,
      ).toBe('requested');
    },
  );

  it('lets two corrections compete for the same remaining value: the second fails on the stale base', async () => {
    const db = seed();
    const first = await requested(db, '600.00', 'corr-key-000015');
    const second = await requested(db, '600.00', 'corr-key-000016');
    const service = serviceFor(db);
    await service.approve(BURSAR, first.id, {}, schoolA, TENANT);
    await expect(
      service.approve(BURSAR, second.id, {}, schoolA, TENANT),
    ).rejects.toThrow(ConflictException);
    expect(money(db.tables.invoices.find((i) => i.id === INV_A)?.balance)).toBe(
      '400.10',
    );
  });

  it('rolls the whole approval back when the audit write fails', async () => {
    const db = seed();
    const row = await requested(db, '150.00', 'corr-key-000017');
    db.failAuditInsert = true;
    await expect(
      serviceFor(db).approve(BURSAR, row.id, {}, schoolA, TENANT),
    ).rejects.toThrow('audit insert rejected');
    expect(
      db.tables.invoice_corrections.find((c) => c.id === row.id)?.status,
    ).toBe('requested');
    expect(money(db.tables.invoices.find((i) => i.id === INV_A)?.balance)).toBe(
      '1000.10',
    );
  });

  it('uses the school-configured approver roles instead of the defaults', async () => {
    const db = seed();
    const service = serviceFor(db);
    const row = await service.request(
      PREPARER,
      INV_B,
      body('100.00', '500.00'),
      'corr-key-000018',
      tenantWide,
      TENANT,
    );
    await expect(
      service.approve(BURSAR, row.id, {}, tenantWide, TENANT),
    ).rejects.toThrow(ForbiddenException);
    const applied = await service.approve(
      DEPUTY,
      row.id,
      {},
      tenantWide,
      TENANT,
    );
    expect(applied.status).toBe('applied');
  });
});

describe('approver role configuration', () => {
  it('falls back to the owner defaults when unconfigured or malformed', () => {
    expect(approverRolesFromSettings(null)).toEqual([
      ...DEFAULT_FINANCE_APPROVER_ROLES,
    ]);
    expect(approverRolesFromSettings({})).toEqual([
      ...DEFAULT_FINANCE_APPROVER_ROLES,
    ]);
    expect(approverRolesFromSettings({ finance_approver_roles: [1] })).toEqual([
      ...DEFAULT_FINANCE_APPROVER_ROLES,
    ]);
  });

  it('honours a configured empty list as nobody can approve', () => {
    expect(approverRolesFromSettings({ finance_approver_roles: [] })).toEqual(
      [],
    );
  });
});
