import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertInvoiceFksInTenant,
  findExistingFinanceInvoice,
} from './invoice-idempotency.helper';

/**
 * R72-13 guards behind POST /finance/invoices.
 *
 * Both helpers exist because the Prisma `postgres` role bypasses RLS: the only
 * isolation on this path is the explicit tenant_id in every WHERE. These tests
 * pin (a) the two-tier replay lookup — PK-by-idempotency-key, then a RECENT
 * pending natural-key match — and (b) the client-supplied-FK guard that stops a
 * tenant-A invoice referencing tenant-B academic/term/fee rows.
 */
describe('finance invoice idempotency helper (R72-13)', () => {
  const invoiceFindFirst = jest.fn();
  const academicYearFindFirst = jest.fn();
  const termFindFirst = jest.fn();
  const feeFindMany = jest.fn();
  const prisma = {
    invoices: { findFirst: invoiceFindFirst },
    academic_years: { findFirst: academicYearFindFirst },
    terms: { findFirst: termFindFirst },
    fee_structures: { findMany: feeFindMany },
  } as unknown as PrismaService;

  // resetAllMocks (not clearAllMocks) so no per-test resolved value can leak
  // into a later test as a persistent implementation.
  afterEach(() => {
    jest.resetAllMocks();
    jest.useRealTimers();
  });

  const dueDate = new Date('2026-09-30T00:00:00.000Z');

  describe('findExistingFinanceInvoice', () => {
    it('resolves a client-minted idempotency key by PK scoped to the caller tenant', async () => {
      const replay = { id: 'req-key-1' };
      invoiceFindFirst.mockResolvedValue(replay);

      await expect(
        findExistingFinanceInvoice(prisma, 'tenant-1', {
          clientRequestId: 'req-key-1',
          studentId: 'student-1',
          totalAmount: '25000.00',
          dueDate,
        }),
      ).resolves.toBe(replay);

      // Without tenant_id the PK lookup could return another tenant's invoice
      // and the caller would treat a foreign row as its own replay.
      expect(invoiceFindFirst).toHaveBeenCalledWith({
        where: { id: 'req-key-1', tenant_id: 'tenant-1' },
        include: {
          invoiceItems: { where: { tenant_id: 'tenant-1' } },
        },
      });
    });

    // Money crosses this boundary as an EXACT decimal string (INV-MONEY): a
    // zero/negative/non-numeric total is garbage, and 'NaN' is what a Decimal
    // built from a bad computation stringifies to — none may be used as a
    // natural key.
    it.each(['0.00', '-5000.00', 'NaN', 'not-money'])(
      'refuses to treat a %p total as a keyless natural-key replay',
      async (totalAmount) => {
        await expect(
          findExistingFinanceInvoice(prisma, 'tenant-1', {
            studentId: 'student-1',
            totalAmount,
            dueDate,
          }),
        ).resolves.toBeNull();

        // A 0/negative/NaN total must never be matched against stored invoices
        // — that would let an empty submit absorb (and cancel) a real bill.
        expect(invoiceFindFirst).not.toHaveBeenCalled();
      },
    );

    it('matches only a RECENT pending, non-deleted invoice for the same tenant/student/total/due date', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-08-15T09:30:00.000Z'));
      const existing = { id: 'inv-7' };
      invoiceFindFirst.mockResolvedValue(existing);

      await expect(
        findExistingFinanceInvoice(prisma, 'tenant-1', {
          studentId: 'student-1',
          totalAmount: '25000.00',
          dueDate,
        }),
      ).resolves.toBe(existing);

      expect(invoiceFindFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          student_id: 'student-1',
          total_amount: '25000.00',
          due_date: dueDate,
          // A settled/cancelled invoice must not absorb a fresh re-bill.
          status: 'pending',
          deleted_at: null,
          // 10-minute window: a legitimate identical re-bill weeks later must
          // NOT be swallowed as a double-submit (that is under-billing).
          created_at: { gte: new Date('2026-08-15T09:20:00.000Z') },
        },
        include: {
          invoiceItems: { where: { tenant_id: 'tenant-1' } },
        },
        orderBy: { created_at: 'desc' },
      });
    });

    it('returns null when no recent replay candidate exists, so the create proceeds', async () => {
      invoiceFindFirst.mockResolvedValue(null);

      await expect(
        findExistingFinanceInvoice(prisma, 'tenant-1', {
          studentId: 'student-1',
          totalAmount: '25000.00',
          dueDate,
        }),
      ).resolves.toBeNull();
      expect(invoiceFindFirst).toHaveBeenCalledTimes(1);
    });
  });

  describe('assertInvoiceFksInTenant', () => {
    const items: Array<{ fee_profile_id?: string }> = [
      { fee_profile_id: 'fee-1' },
      { fee_profile_id: 'fee-2' },
      // Duplicate + fee-less lines: the lookup must dedupe, not over-count.
      { fee_profile_id: 'fee-1' },
      {},
    ];

    it('404s on a foreign-tenant academic year and never reaches the term/fee lookups', async () => {
      academicYearFindFirst.mockResolvedValue(null);

      await expect(
        assertInvoiceFksInTenant(
          prisma,
          'tenant-1',
          'year-of-tenant-2',
          'term-1',
          items,
        ),
      ).rejects.toThrow(new NotFoundException('Academic year not found'));

      expect(academicYearFindFirst).toHaveBeenCalledWith({
        where: { id: 'year-of-tenant-2', tenant_id: 'tenant-1' },
        select: { id: true },
      });
      expect(termFindFirst).not.toHaveBeenCalled();
      expect(feeFindMany).not.toHaveBeenCalled();
    });

    it('404s on a foreign-tenant term and never reaches the fee lookup', async () => {
      academicYearFindFirst.mockResolvedValue({ id: 'year-1' });
      termFindFirst.mockResolvedValue(null);

      await expect(
        assertInvoiceFksInTenant(
          prisma,
          'tenant-1',
          'year-1',
          'term-of-tenant-2',
          items,
        ),
      ).rejects.toThrow(new NotFoundException('Term not found'));

      expect(termFindFirst).toHaveBeenCalledWith({
        where: {
          id: 'term-of-tenant-2',
          tenant_id: 'tenant-1',
          academic_year_id: 'year-1',
        },
        select: { id: true },
      });
      expect(feeFindMany).not.toHaveBeenCalled();
    });

    it('404s when any line fee structure is missing, retired or foreign-tenant', async () => {
      academicYearFindFirst.mockResolvedValue({ id: 'year-1' });
      termFindFirst.mockResolvedValue({ id: 'term-1' });
      // Only one of the two distinct fee ids resolves in-tenant + active.
      feeFindMany.mockResolvedValue([{ id: 'fee-1' }]);

      await expect(
        assertInvoiceFksInTenant(prisma, 'tenant-1', 'year-1', 'term-1', items),
      ).rejects.toThrow(new NotFoundException('Fee structure not found'));
    });

    it('accepts in-tenant FKs and looks up each distinct fee id once, tenant-scoped and active-only', async () => {
      academicYearFindFirst.mockResolvedValue({ id: 'year-1' });
      termFindFirst.mockResolvedValue({ id: 'term-1' });
      feeFindMany.mockResolvedValue([
        {
          id: 'fee-1',
          academic_year_id: 'year-1',
          organization_id: null,
        },
        {
          id: 'fee-2',
          academic_year_id: 'year-1',
          organization_id: null,
        },
      ]);

      await expect(
        assertInvoiceFksInTenant(prisma, 'tenant-1', 'year-1', 'term-1', items),
      ).resolves.toBeUndefined();

      // is_active/deleted_at keep a retired structure from being charged, and
      // tenant_id keeps tenant-B's fee off a tenant-A invoice line.
      expect(feeFindMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['fee-1', 'fee-2'] },
          tenant_id: 'tenant-1',
          is_active: true,
          deleted_at: null,
        },
        select: {
          id: true,
          academic_year_id: true,
          organization_id: true,
        },
        take: 2,
      });
    });

    it('skips the optional term and fee lookups when the payload carries neither', async () => {
      academicYearFindFirst.mockResolvedValue({ id: 'year-1' });

      await expect(
        assertInvoiceFksInTenant(prisma, 'tenant-1', 'year-1'),
      ).resolves.toBeUndefined();

      expect(termFindFirst).not.toHaveBeenCalled();
      expect(feeFindMany).not.toHaveBeenCalled();
    });

    it('skips the fee lookup when no invoice line references a fee structure', async () => {
      academicYearFindFirst.mockResolvedValue({ id: 'year-1' });
      termFindFirst.mockResolvedValue({ id: 'term-1' });

      await expect(
        assertInvoiceFksInTenant(prisma, 'tenant-1', 'year-1', 'term-1', [
          {},
          { fee_profile_id: undefined },
        ]),
      ).resolves.toBeUndefined();

      expect(feeFindMany).not.toHaveBeenCalled();
    });
  });
});
