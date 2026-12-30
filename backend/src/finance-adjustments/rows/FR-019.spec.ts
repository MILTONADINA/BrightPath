import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { FinanceCorrectionsService } from '../finance-corrections.service';
import { balancedEntries } from '../finance-corrections-headroom.helper';
import { FinanceCorrectionsReadService } from '../finance-corrections-read.service';
import { FinanceCorrectionsController } from '../finance-corrections.controller';
import { FINANCE_ADJUSTMENTS_OPERATION_KEY } from '../finance-adjustments-admission.guard';
import * as catalogue from '../finance-adjustments.catalogue';
import * as fx from './row-fixtures';
import { APPROVER, CORRECTION, INTENT_2, principal } from './row-fixtures';
import {
  correctionPrisma,
  correctionRow,
  prepareDto,
} from './correction-fixtures';

describe('FR-019 one authorized, balanced correction that preserves prior facts', () => {
  it('entries are balanced (sum to zero)', () => {
    const sum = balancedEntries('refund', 1234n).reduce(
      (acc, e) => acc + BigInt(e.amount_minor),
      0n,
    );
    expect(sum).toBe(0n);
  });

  it('refuses a stale base at preparation', async () => {
    const prisma = correctionPrisma([1000n]);
    await expect(
      new FinanceCorrectionsService(prisma as never).prepare(
        principal(),
        prepareDto({ base_version: 0 }),
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('refuses a stale base at approval when another correction landed first', async () => {
    const prisma = correctionPrisma([5000n]);
    prisma.ledger_corrections.findFirst.mockResolvedValue(
      correctionRow({ base_version: 0 }),
    );
    await expect(
      new FinanceCorrectionsService(prisma as never).decide(
        principal({ actorId: APPROVER }),
        CORRECTION,
        {
          intent_id: INTENT_2,
          decision: 'approved',
        },
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('refuses a wrong currency', async () => {
    const prisma = correctionPrisma();
    await expect(
      new FinanceCorrectionsService(prisma as never).prepare(
        principal(),
        prepareDto({ currency: 'UGX', amount: '100' }),
      ),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('appends a linked row and never edits the source settlement', async () => {
    const prisma = correctionPrisma();
    prisma.ledger_corrections.create.mockResolvedValue(correctionRow());
    const res = await new FinanceCorrectionsService(prisma as never).prepare(
      principal(),
      prepareDto(),
    );
    expect(res.state).toBe('pending_approval');
    expect(prisma.ledger_settlements.updateMany).not.toHaveBeenCalled();
    expect(
      prisma.ledger_corrections.create.mock.calls[0][0].data,
    ).toMatchObject({ source_id: res.source_id, reason: 'overpaid' });
  });
});

describe('FR-019 scoped correction reads for a distinct approver (GET /finance/corrections[/:id])', () => {
  function readPrisma() {
    const prisma = correctionPrisma([]);
    prisma.ledger_settlements.findFirst.mockResolvedValue({
      id: fx.SETTLEMENT,
      amount_minor: 150000n,
      currency: 'KES',
    });
    return prisma;
  }

  it('reads one correction with tenant AND school predicates from the server principal', async () => {
    const prisma = readPrisma();
    prisma.ledger_corrections.findFirst.mockResolvedValue(correctionRow());
    const res = await new FinanceCorrectionsReadService(prisma as never).get(
      principal({ actorId: APPROVER }),
      CORRECTION,
    );
    expect(prisma.ledger_corrections.findFirst.mock.calls[0][0].where).toEqual({
      id: CORRECTION,
      tenant_id: fx.TENANT,
      organization_id: fx.SCHOOL,
    });
    expect(
      prisma.ledger_settlements.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: fx.TENANT,
      organization_id: fx.SCHOOL,
    });
    expect(res).toMatchObject({
      id: CORRECTION,
      state: 'pending_approval',
      caller_is_preparer: false,
      entries: [],
    });
    expect(res.money).toEqual({
      amount: '100.00',
      amount_minor: '10000',
      currency: 'KES',
      exponent: 2,
    });
    expect(res).not.toHaveProperty('payer_ref');
    expect(res).not.toHaveProperty('student_id');
  });

  it('answers the uniform 404 for an id in another school or tenant', async () => {
    const prisma = readPrisma();
    prisma.ledger_corrections.findFirst.mockResolvedValue(null);
    await expect(
      new FinanceCorrectionsReadService(prisma as never).get(
        principal({ organizationId: fx.OTHER_SCHOOL }),
        CORRECTION,
      ),
    ).rejects.toMatchObject({
      status: 404,
      response: expect.objectContaining({ code: 'FINANCE.RESOURCE.NOT_FOUND' }),
    });
    expect(
      prisma.ledger_corrections.findFirst.mock.calls[0][0].where
        .organization_id,
    ).toBe(fx.OTHER_SCHOOL);
    expect(prisma.ledger_settlements.findFirst).not.toHaveBeenCalled();
  });

  it('feature 18 FR-002: lists with scope predicates and declares an overflowing keyset page INCOMPLETE', async () => {
    const prisma = readPrisma();
    const rows = [1, 2, 3].map((n) =>
      correctionRow({ id: `bbbbbbbb-bbbb-4bbb-8bbb-00000000000${n}` }),
    );
    prisma.ledger_corrections.findMany.mockResolvedValue(rows);
    const res = await new FinanceCorrectionsReadService(prisma as never).list(
      principal({ actorId: APPROVER }),
      {
        status: 'pending_approval',
        limit: 2,
      },
    );
    const args = prisma.ledger_corrections.findMany.mock.calls[0][0];
    expect(args.where).toMatchObject({
      tenant_id: fx.TENANT,
      organization_id: fx.SCHOOL,
      decision: { is: null },
    });
    expect(args.orderBy).toEqual({ id: 'asc' });
    expect(args.take).toBe(3);
    expect(res.items).toHaveLength(2);
    expect(res.next_cursor).toBe(rows[1].id);
    expect(res.completeness).toBe('INCOMPLETE');
  });

  it.each([0, 1, 2])(
    'feature 18 FR-002: declares a terminal page of %i rows COMPLETE',
    async (count) => {
      const prisma = readPrisma();
      prisma.ledger_corrections.findMany.mockResolvedValue(
        Array.from({ length: count }, () => correctionRow()),
      );
      const moduleRef = await Test.createTestingModule({
        providers: [
          FinanceCorrectionsReadService,
          { provide: PrismaService, useValue: prisma },
        ],
      }).compile();
      const res = await moduleRef
        .get(FinanceCorrectionsReadService)
        .list(principal(), { limit: 2 });
      expect(res.items).toHaveLength(count);
      expect(res.next_cursor).toBeNull();
      expect(res.completeness).toBe('COMPLETE');
    },
  );

  it('caps the page at 100 and continues after the cursor', async () => {
    const prisma = readPrisma();
    await new FinanceCorrectionsReadService(prisma as never).list(principal(), {
      limit: 500,
      after: CORRECTION,
    });
    const args = prisma.ledger_corrections.findMany.mock.calls[0][0];
    expect(args.take).toBe(101);
    expect(args.where.id).toEqual({ gt: CORRECTION });
  });

  it('declares both reads read-only (NONE), dark, and admitted by either correction capability', () => {
    for (const id of ['finance.correction.list', 'finance.correction.get']) {
      const op = catalogue.findFinanceAdjustmentsOperation(id);
      expect(op).toMatchObject({
        method: 'GET',
        idempotency: 'NONE',
        release: 'DISABLED',
        row: 'BP-FIN-CORRECTION-001',
      });
      expect(op?.capabilities).toEqual([
        'finance.correction.approve',
        'finance.correction.append',
      ]);
      expect(catalogue.isFinanceAdjustmentsOperationAdmitted(op!, true)).toBe(
        false,
      );
    }
  });

  it('binds each controller handler to its catalogue operation', () => {
    const proto = FinanceCorrectionsController.prototype;
    expect(
      Reflect.getMetadata(FINANCE_ADJUSTMENTS_OPERATION_KEY, proto.list),
    ).toBe('finance.correction.list');
    expect(
      Reflect.getMetadata(FINANCE_ADJUSTMENTS_OPERATION_KEY, proto.get),
    ).toBe('finance.correction.get');
  });
});
