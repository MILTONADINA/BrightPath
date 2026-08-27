/**
 * INV-MONEY-002 — the /finance write endpoints carry money as EXACT DECIMAL
 * STRINGS.
 *
 * `FinanceCreateFeeStructureDto.amount`, `FinanceUpdateFeeStructureDto.amount`
 * and every money field on `CreateInvoiceWithItemsDto` are guarded by
 * `@IsExactMoney` (backend/src/common/exact-money.decorator.ts), which requires
 * a string matching /^(0|[1-9]\d*)(\.\d{1,2})?$/ and REJECTS a JSON number
 * outright. When the client posted `amount: 25000` every fee-structure create
 * came back 400 in production.
 *
 * These tests pin the wire body, not the call: a regression that puts a number
 * back on the wire fails here.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockPost = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: vi.fn(),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: vi.fn(),
  },
}));

import {
  createFeeStructure,
  updateFeeStructure,
  createInvoiceFromHook,
} from '@/lib/api/financial';
import {
  divideExactMoneyByInteger,
  sumExactMoney,
  toExactMoneyString,
} from '@/lib/exact-money';

/** The exact shape @IsExactMoney accepts. */
const EXACT_MONEY = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;

beforeEach(() => {
  vi.clearAllMocks();
  mockPost.mockImplementation((_url: string, body: Record<string, unknown>) =>
    Promise.resolve({ data: { id: 'f1', amount: '0.00', ...body } }),
  );
  mockPatch.mockImplementation((_url: string, body: Record<string, unknown>) =>
    Promise.resolve({ data: { id: 'f1', amount: '0.00', ...body } }),
  );
});

describe('POST /finance/fee-structures sends an exact decimal string', () => {
  const baseInput = {
    academic_year_id: '11111111-1111-1111-1111-111111111111',
    name: 'Tuition Fee - Term 1',
    category: 'tuition' as const,
    billing_frequency: 'per_term' as const,
  };

  it('sends the amount the admin typed, verbatim and as a string', async () => {
    await createFeeStructure({ ...baseInput, amount: '25000.55' });

    const [url, body] = mockPost.mock.calls[0] as [string, { amount: unknown }];
    expect(url).toBe('/finance/fee-structures');
    expect(typeof body.amount).toBe('string');
    expect(body.amount).toBe('25000.55');
    expect(body.amount as string).toMatch(EXACT_MONEY);
  });

  it('never puts a JSON number on the wire, even when a caller holds one', async () => {
    // A legacy/untyped caller with a number must still produce a string body —
    // this is the exact break the round-122 DTO retype exposed.
    await createFeeStructure({
      ...baseInput,
      amount: 25000 as unknown as string,
    });

    const [, body] = mockPost.mock.calls[0] as [string, { amount: unknown }];
    expect(typeof body.amount).not.toBe('number');
    expect(body.amount).toBe('25000.00');
  });

  it('refuses a value that cannot be sent exactly instead of rounding it', async () => {
    await expect(
      createFeeStructure({
        ...baseInput,
        amount: (0.1 + 0.2) as unknown as string,
      }),
    ).rejects.toThrow(/exact amount/);
    expect(mockPost).not.toHaveBeenCalled();
  });
});

describe('PATCH /finance/fee-structures/:id sends an exact decimal string', () => {
  it('keeps the edited amount a string', async () => {
    await updateFeeStructure('f1', { amount: '6000.00' });

    const [url, body] = mockPatch.mock.calls[0] as [string, { amount: unknown }];
    expect(url).toBe('/finance/fee-structures/f1');
    expect(typeof body.amount).toBe('string');
    expect(body.amount as string).toMatch(EXACT_MONEY);
  });

  it('leaves a patch that carries no amount untouched', async () => {
    await updateFeeStructure('f1', { name: 'Renamed' });
    expect(mockPatch).toHaveBeenCalledWith('/finance/fee-structures/f1', {
      name: 'Renamed',
    });
  });
});

describe('POST /finance/invoices sends exact decimal strings', () => {
  it('sends every money field — totals and line items — as strings', async () => {
    await createInvoiceFromHook({
      student_id: '22222222-2222-2222-2222-222222222222',
      invoice_number: 'INV-2026-001',
      academic_year_id: '11111111-1111-1111-1111-111111111111',
      issue_date: '2026-03-01',
      due_date: '2026-03-31',
      total_amount: '30000.10',
      discount_amount: '0.05',
      items: [
        { description: 'Tuition', amount: '15000.05', quantity: 1, unit_price: '15000.05' },
        { description: 'Books', amount: '15000.05', quantity: 1, unit_price: '15000.05' },
      ],
    });

    const [url, body] = mockPost.mock.calls[0] as [
      string,
      {
        total_amount: unknown;
        discount_amount: unknown;
        items: { amount: unknown; unit_price: unknown }[];
      },
    ];
    expect(url).toBe('/finance/invoices');
    for (const value of [
      body.total_amount,
      body.discount_amount,
      ...body.items.flatMap((item) => [item.amount, item.unit_price]),
    ]) {
      expect(typeof value).toBe('string');
      expect(value as string).toMatch(EXACT_MONEY);
    }
    expect(body.total_amount).toBe('30000.10');
  });
});

describe('exact-money conversion refuses what a float cannot carry', () => {
  it('converts only exactly-representable values', () => {
    expect(toExactMoneyString('0.5')).toBe('0.50');
    expect(toExactMoneyString(25000)).toBe('25000.00');
    expect(() => toExactMoneyString(0.1 + 0.2)).toThrow(/exact amount/);
    expect(() => toExactMoneyString(Number.NaN)).toThrow(/exact amount/);
    expect(() => toExactMoneyString(1e-7)).toThrow(/exact amount/);
    expect(() => toExactMoneyString('1,000')).toThrow(/exact amount/);
    expect(() => toExactMoneyString('-5.00')).toThrow(/exact amount/);
  });

  it('sums line items in minor units, not in floating point', () => {
    // 0.1 + 0.2 === 0.30000000000000004 in IEEE-754; the ledger total must be
    // "0.30" exactly, which is only reachable through integer minor units.
    expect(sumExactMoney(['0.10', '0.20'])).toBe('0.30');
    expect(sumExactMoney(['15000.05', '15000.05'])).toBe('30000.10');
  });

  it('derives installment previews in minor units without Number conversion', () => {
    expect(divideExactMoneyByInteger('0.30', 3)).toBe('0.10');
    expect(divideExactMoneyByInteger('9007199254740993.00', 3)).toBe(
      '3002399751580331.00',
    );
    expect(divideExactMoneyByInteger('10.00', 0)).toBeNull();
  });
});
