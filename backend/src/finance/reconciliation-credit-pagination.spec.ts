import { ConflictException } from '@nestjs/common';
import { ReconciliationCreditService } from './reconciliation-credit.service';

const tenantId = '00000000-0000-4000-8000-000000000001';
const studentId = '00000000-0000-4000-8000-000000000002';
const generationA = 'a'.repeat(32);
const generationB = 'b'.repeat(32);
const rows = Array.from({ length: 26 }, (_, index) => ({
  id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
  amount: '10',
  remaining_balance: '5',
  expires_at: new Date('2026-12-31T00:00:00.000Z'),
  created_at: new Date(`2026-08-25T10:${String(index).padStart(2, '0')}:00Z`),
}));

describe('ReconciliationCreditService available-credit pagination', () => {
  const tx = {
    credit_notes: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    $queryRaw: jest.fn(),
  };
  const prisma = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
  };
  const service = new ReconciliationCreditService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.tenants.findUnique.mockResolvedValue({ timezone: 'Africa/Nairobi' });
    tx.credit_notes.findFirst.mockResolvedValue({ id: rows[25].id });
    tx.credit_notes.findMany.mockResolvedValue(rows);
    tx.credit_notes.count.mockResolvedValue(rows.length);
    tx.$queryRaw.mockImplementation((query) =>
      query.strings.join(' ').includes('finance_credit_note_is_coherent')
        ? Promise.resolve([{ poisoned: false }])
        : Promise.resolve([{ generation: generationA }]),
    );
  });

  it('returns a bounded page and continues inclusively at the first unseen note', async () => {
    const first = await service.getCreditNotes(studentId, tenantId, undefined, {
      limit: 25,
    });
    tx.credit_notes.findMany.mockResolvedValueOnce([rows[25]]);
    const second = await service.getCreditNotes(
      studentId,
      tenantId,
      undefined,
      { limit: 25, after: first.meta.nextCursor! },
    );

    expect(first).toMatchObject({
      success: true,
      data: expect.any(Array),
      meta: {
        total: 26,
        limit: 25,
        hasMore: true,
        generation: generationA,
      },
    });
    expect(first.data).toHaveLength(25);
    expect(first.data[0]).toMatchObject({
      amount: '10.00',
      remaining_balance: '5.00',
      expires_at: '2026-12-31',
      created_at: expect.stringMatching(/^2026-08-25T/),
    });
    expect(tx.credit_notes.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: tenantId,
          students: {
            is: {
              AND: expect.arrayContaining([{ tenant_id: tenantId }]),
            },
          },
        }),
      }),
    );
    expect(second.data).toEqual([
      expect.objectContaining({
        id: rows[25].id,
        amount: '10.00',
        remaining_balance: '5.00',
      }),
    ]);
    expect(tx.credit_notes.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        cursor: { id: rows[25].id },
        skip: 0,
        take: 26,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      }),
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'RepeatableRead',
      timeout: 10_000,
    });
  });

  it('rejects malformed and cross-scope anchors before cohort reads', async () => {
    const validPage = await service.getCreditNotes(
      studentId,
      tenantId,
      undefined,
      { limit: 25 },
    );
    const malformed = Buffer.from(
      JSON.stringify({
        version: 1,
        kind: 'report-generation',
        id: 'not-a-uuid',
        position: 'at',
        generation: generationA,
      }),
    ).toString('base64url');
    jest.clearAllMocks();
    prisma.tenants.findUnique.mockResolvedValue({ timezone: 'Africa/Nairobi' });

    await expect(
      service.getCreditNotes(studentId, tenantId, undefined, {
        after: malformed,
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(tx.credit_notes.findFirst).not.toHaveBeenCalled();
    expect(tx.$queryRaw).not.toHaveBeenCalled();

    const actorScope = {
      tenantWide: false,
      organizationIds: ['00000000-0000-4000-8000-000000000777'],
    };
    tx.credit_notes.findFirst.mockResolvedValue(null);
    await expect(
      service.getCreditNotes(studentId, tenantId, actorScope, {
        after: validPage.meta.nextCursor!,
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(tx.credit_notes.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: rows[25].id,
        tenant_id: tenantId,
        student_id: studentId,
        status: 'active',
        remaining_balance: { gt: 0 },
        deleted_at: null,
        students: {
          is: {
            AND: expect.arrayContaining([
              { tenant_id: tenantId },
              { organization_id: { in: actorScope.organizationIds } },
            ]),
          },
        },
      }),
      select: { id: true },
    });
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(tx.credit_notes.findMany).not.toHaveBeenCalled();
  });

  it('rejects a continuation after any available-credit value changes', async () => {
    const first = await service.getCreditNotes(studentId, tenantId, undefined, {
      limit: 25,
    });
    tx.$queryRaw
      .mockResolvedValueOnce([{ poisoned: false }])
      .mockResolvedValueOnce([{ generation: generationB }]);

    await expect(
      service.getCreditNotes(studentId, tenantId, undefined, {
        limit: 25,
        after: first.meta.nextCursor!,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.credit_notes.findMany).toHaveBeenCalledTimes(1);
  });

  it('fails the whole page when a refund-backed credit asset has a duplicate or incoherent sibling', async () => {
    tx.$queryRaw.mockResolvedValueOnce([{ poisoned: true }]);

    await expect(
      service.getCreditNotes(studentId, tenantId, undefined, { limit: 25 }),
    ).rejects.toThrow(
      'Credit-note list relation ownership could not be established',
    );
    expect(tx.credit_notes.findMany).not.toHaveBeenCalled();
    expect(tx.credit_notes.count).not.toHaveBeenCalled();
    const proof = tx.$queryRaw.mock.calls[0][0];
    expect(proof.strings.join('?')).toContain(
      'NOT public.finance_credit_note_is_coherent',
    );
  });
});
