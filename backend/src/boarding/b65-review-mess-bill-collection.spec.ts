import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { asPrisma, matches } from '../common/testing/in-memory-where';
import { BoardingExeatService } from './boarding-exeat.service';
import { CreateMessBillDto, UpdateMessBillDto } from './dto/boarding.dto';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const BILL = '33333333-3333-4333-8333-333333333333';
const ALLOCATION = '55555555-5555-4555-8555-555555555555';
const scope = { tenantWide: false, organizationIds: [SCHOOL] };

function fixture(initialPaid = '0.00') {
  const row = {
    id: BILL,
    tenant_id: TENANT,
    total_amount: new Prisma.Decimal('100.00'),
    amount_paid: new Prisma.Decimal(initialPaid),
    payment_status: initialPaid === '0.00' ? 'pending' : 'partial',
    notes: null as string | null,
    hostel_allocations: {
      id: ALLOCATION,
      tenant_id: TENANT,
      hostel_rooms: {
        university_hostels: { tenant_id: TENANT, organization_id: SCHOOL },
      },
      student_program_enrollments: {
        tenant_id: TENANT,
        students: { tenant_id: TENANT, organization_id: SCHOOL },
      },
    },
  };
  const db = {
    hostel_allocations: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          matches(row.hostel_allocations, where)
            ? row.hostel_allocations
            : null,
      ),
    },
    mess_bills: {
      create: jest.fn(
        async ({ data }: { data: Prisma.mess_billsUncheckedCreateInput }) => {
          row.amount_paid = new Prisma.Decimal(String(data.amount_paid ?? 0));
          return { ...row };
        },
      ),
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          matches(row, where) ? { ...row } : null,
      ),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: UpdateMessBillDto;
        }) => {
          if (!matches(row, where)) return { count: 0 };
          if (data.amount_paid !== undefined) {
            row.amount_paid = new Prisma.Decimal(data.amount_paid);
          }
          if (data.notes !== undefined) row.notes = data.notes;
          return { count: 1 };
        },
      ),
    },
    payments: { create: jest.fn() },
    audit_logs: { create: jest.fn() },
  };
  return { row, db, service: new BoardingExeatService(asPrisma(db)) };
}

async function patch(
  f: ReturnType<typeof fixture>,
  body: Record<string, unknown>,
) {
  const dto = await new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }).transform(body, { type: 'body', metatype: UpdateMessBillDto });
  return f.service.updateMessBill(BILL, dto, TENANT, scope);
}

// PR #863 / SEC-023 sibling: a metadata PATCH still authors a collected total.
// This is a synthetic service/DTO proof, not a live payment or a browser journey.
describe('B65-C1 INV-MONEY-018 mess-bill metadata must not record collection', () => {
  it('refuses unaudited initial collection through mess-bill creation', async () => {
    const f = fixture();
    const attempt = async () => {
      const dto = await new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }).transform(
        {
          hostel_allocation_id: ALLOCATION,
          billing_period_start: '2026-12-01',
          billing_period_end: '2026-12-31',
          total_amount: '100.00',
          amount_paid: '100.00',
        },
        { type: 'body', metatype: CreateMessBillDto },
      );
      return f.service.createMessBill({ ...dto, tenant_id: TENANT }, scope);
    };
    const error = await attempt().catch((e: unknown) => e);
    expect({
      refused: error instanceof BadRequestException,
      amountPaid: f.row.amount_paid.toFixed(2),
      billsCreated: f.db.mess_bills.create.mock.calls.length,
      paymentFacts: f.db.payments.create.mock.calls.length,
      auditFacts: f.db.audit_logs.create.mock.calls.length,
    }).toEqual({
      refused: true,
      amountPaid: '0.00',
      billsCreated: 0,
      paymentFacts: 0,
      auditFacts: 0,
    });
  });

  it.each([
    ['invent collection', '0.00', '100.00'],
    ['erase collection', '50.00', '0.00'],
  ])(
    'refuses an unaudited amount_paid PATCH: %s',
    async (_name, initial, next) => {
      const f = fixture(initial);
      const error = await patch(f, { amount_paid: next }).catch(
        (e: unknown) => e,
      );
      expect({
        refused: error instanceof BadRequestException,
        amountPaid: f.row.amount_paid.toFixed(2),
        paymentFacts: f.db.payments.create.mock.calls.length,
        auditFacts: f.db.audit_logs.create.mock.calls.length,
      }).toEqual({
        refused: true,
        amountPaid: initial,
        paymentFacts: 0,
        auditFacts: 0,
      });
    },
  );

  it('control: permits an ordinary notes-only PATCH without changing collection', async () => {
    const f = fixture('50.00');
    await patch(f, { notes: 'Synthetic dietary note' });
    expect(f.row.notes).toBe('Synthetic dietary note');
    expect(f.row.amount_paid.toFixed(2)).toBe('50.00');
    expect(f.db.payments.create).not.toHaveBeenCalled();
  });

  it('control: the school predicate refuses a sibling-school bill', async () => {
    const f = fixture();
    f.row.hostel_allocations.hostel_rooms.university_hostels.organization_id =
      '44444444-4444-4444-8444-444444444444';
    await expect(patch(f, { notes: 'Not authorized' })).rejects.toThrow(
      'Mess bill not found',
    );
    expect(f.db.mess_bills.updateMany).not.toHaveBeenCalled();
  });
});
