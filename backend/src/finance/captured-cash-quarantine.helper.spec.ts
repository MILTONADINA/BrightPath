import type { Prisma } from '@prisma/client';
import { reverseCapturedFeeAllocations } from './captured-cash-quarantine.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const PAYMENT = '22222222-2222-4222-8222-222222222222';

function exactResult(overrides: Record<string, bigint> = {}) {
  return {
    allocations: 1n,
    valid_allocations: 1n,
    allocation_invoices: 1n,
    owned_invoices: 1n,
    reversed_invoices: 1n,
    deleted_allocations: 1n,
    direct_targets: 0n,
    exact_direct_targets: 0n,
    metadata_targets: 0n,
    exact_metadata_targets: 0n,
    neutralized_metadata_targets: 0n,
    overpayment_targets: 0n,
    identity_duplicates: 0n,
    ...overrides,
  };
}

describe('captured-cash allocation reversal', () => {
  it('locks, debits, deletes, and derives overdue from the tenant-local day', async () => {
    const query = jest.fn().mockResolvedValue([exactResult()]);
    const tx = { $queryRaw: query } as unknown as Prisma.TransactionClient;

    await expect(
      reverseCapturedFeeAllocations(tx, {
        tenantId: TENANT,
        paymentId: PAYMENT,
        // 23:30Z is Aug 27 in Nairobi but Aug 26 in Los Angeles.
        processedAt: '2026-08-26T23:30:00.000Z',
      }),
    ).resolves.toBe(1);

    const sql = query.mock.calls[0][0] as { text: string; values: unknown[] };
    expect(sql.text).toContain('FROM public.tenants AS tenant');
    expect(sql.text).toContain('pg_timezone_names');
    expect(sql.text).toContain('AT TIME ZONE');
    expect(sql.text).toContain('invoice.due_date < clock.local_date');
    expect(sql.text).not.toContain('CURRENT_DATE');
    expect(sql.text).toContain('FOR UPDATE OF allocation');
    expect(sql.text).toContain('direct_target_effect');
    expect(sql.text).toContain('UPDATE public.invoices');
    expect(sql.text).toContain('DELETE FROM public.payment_allocations');
    expect(sql.text).toContain('locked_credit_applications');
    expect(sql.text).toContain('locked_credit_notes');
    expect(sql.text).toContain('finance_credit_note_is_coherent');
    expect(sql.text).toContain('manual_metadata_entries');
    expect(sql.text).toContain('metadata_payment_cardinality AS MATERIALIZED');
    expect(sql.text).toContain('OR cardinality.invoice_count = 1');
    expect(sql.text).toContain('gross.amount >= COALESCE(manual.amount, 0)');
    expect(sql.text).toContain('metadata_gross_effects');
    expect(sql.text).toContain('identity_duplicates');
    expect(sql.text).toContain('count(*) - count(DISTINCT id)');
    expect(sql.text).toContain('WHERE payment.id = allocation.payment_id');
    expect(sql.values).toContain('2026-08-26T23:30:00.000Z');
    expect(sql.values).toContain(TENANT);
    expect(sql.values).toContain(PAYMENT);
  });

  it('reverses one exact legacy direct credit even when no allocation row exists', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([
        exactResult({
          allocations: 0n,
          valid_allocations: 0n,
          deleted_allocations: 0n,
          direct_targets: 1n,
          exact_direct_targets: 1n,
        }),
      ]),
    } as unknown as Prisma.TransactionClient;

    await expect(
      reverseCapturedFeeAllocations(tx, {
        tenantId: TENANT,
        paymentId: PAYMENT,
      }),
    ).resolves.toBe(0);
    const sql = (tx.$queryRaw as jest.Mock).mock.calls[0][0] as {
      text: string;
    };
    expect(sql.text).toContain('COALESCE(bool_and');
    expect(sql.text).toContain('manual_refunded_amount');
    expect(sql.text).toContain('<= payment.amount');
    expect(sql.text).toContain('WHERE direct.amount IS NOT NULL');
    expect(sql.text).toContain("'pending', 'failed', 'cancelled', 'verified'");
    expect(sql.text).toContain('THEN 0::numeric');
  });

  it.each([
    ['foreign-tenant allocation', { valid_allocations: 0n }],
    ['missing or under-credited invoice', { reversed_invoices: 0n }],
    ['undeleted allocation', { deleted_allocations: 0n }],
    ['malformed direct target effect', { direct_targets: 1n }],
    ['malformed metadata target', { metadata_targets: 1n }],
    ['unsupported overpayment target', { overpayment_targets: 1n }],
    ['amplified relation identity', { identity_duplicates: 1n }],
    [
      'paired malformed counters',
      { direct_targets: -1n, exact_direct_targets: -1n },
    ],
  ])('fails closed for a %s', async (_case, overrides) => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([exactResult(overrides)]),
    } as unknown as Prisma.TransactionClient;

    await expect(
      reverseCapturedFeeAllocations(tx, {
        tenantId: TENANT,
        paymentId: PAYMENT,
      }),
    ).rejects.toThrow('Captured fee allocation reversal was not exact');
  });

  it('compares PostgreSQL counts exactly beyond the IEEE safe-integer boundary', async () => {
    const roundedDown = BigInt(Number.MAX_SAFE_INTEGER) + 1n;
    const distinctButSameNumber = roundedDown + 1n;
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([
        exactResult({
          allocations: distinctButSameNumber,
          valid_allocations: roundedDown,
          deleted_allocations: distinctButSameNumber,
        }),
      ]),
    } as unknown as Prisma.TransactionClient;

    await expect(
      reverseCapturedFeeAllocations(tx, {
        tenantId: TENANT,
        paymentId: PAYMENT,
      }),
    ).rejects.toThrow('Captured fee allocation reversal was not exact');
  });
});
