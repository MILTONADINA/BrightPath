/**
 * FR-009 (BP-GLOBAL-AC-006): no currency is a compiled-in default.
 *
 * Every money value carries exactly one explicit ISO 4217 code from its own
 * record or from the tenant's configuration; a missing unit is refused with
 * FINANCE.CURRENCY.UNRESOLVED (422) and is never substituted with KES, USD or
 * any other value. Reports group by currency and never sum across units.
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import * as currencyModule from './currency-default';
import {
  exactCurrencyWhere,
  explicitCurrencyOrNull,
  labelMoney,
  requireExplicitCurrency,
  sameExplicitCurrency,
} from './currency-default';
import {
  currencyForRecordedPayment,
  resolveTenantCurrency,
} from '../financial/financial-currency.helper';
import {
  canonicalReconciliationCurrency,
  sameCurrencyWhere,
} from './reconciliation-currency';
import { sameCurrencySql } from './finance-analytics-scope.helper';
import { payableBankAccountWhere } from './bank-transfer-destination.helper';
import { foldLedgerGroups, toReportRow } from './report-currency.helper';
import { displayMoney, displayPlatformMoney } from './finance-pdf-money.helper';
import { foldHistoricalMrr } from '../platform/platform-mrr.helper';

const expectUnresolved = (fn: () => unknown) => {
  let caught: unknown;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(DomainException);
  expect((caught as DomainException).code).toBe(
    ErrorCode.FINANCE_CURRENCY_UNRESOLVED,
  );
  expect((caught as DomainException).getStatus()).toBe(422);
};

const expectUnresolvedAsync = async (promise: Promise<unknown>) => {
  await expect(promise).rejects.toBeInstanceOf(DomainException);
  await promise.catch((error: DomainException) => {
    expect(error.code).toBe(ErrorCode.FINANCE_CURRENCY_UNRESOLVED);
  });
};

const tenantsReader = (row: { currency: string | null } | null) =>
  ({
    tenants: { findUnique: jest.fn().mockResolvedValue(row) },
  }) as unknown as Parameters<typeof resolveTenantCurrency>[0];

describe('FR-009 explicit currency — no compiled-in default', () => {
  it('exports no default currency constant at all', () => {
    const exported = Object.keys(currencyModule);
    expect(exported).not.toContain('DEFAULT_CURRENCY');
    expect(exported).not.toContain('PLATFORM_DEFAULT_CURRENCY');
  });

  it('no backend source file references a DEFAULT_CURRENCY identifier', () => {
    const root = join(__dirname, '..');
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (path.endsWith('.ts') && !path.endsWith('.spec.ts')) {
          const code = readFileSync(path, 'utf8')
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/\/\/.*$/gm, '');
          if (/\b(PLATFORM_)?DEFAULT_CURRENCY\b/.test(code)) offenders.push(path);
        }
      }
    };
    walk(root);
    expect(offenders).toEqual([]);
  });

  describe('requireExplicitCurrency', () => {
    it.each([null, undefined, '', '   ', 'KE', 'XYZ1', 'ZZZ'])(
      'refuses %p instead of substituting a unit',
      (value) => {
        expectUnresolved(() => requireExplicitCurrency(value, 'invoice'));
      },
    );

    it('returns the record’s own code, canonicalised', () => {
      expect(requireExplicitCurrency(' ngn ', 'invoice')).toBe('NGN');
      expect(requireExplicitCurrency('GHS', 'invoice')).toBe('GHS');
    });

    it('never leaks an identifier into the refusal', () => {
      try {
        requireExplicitCurrency(null, 'invoice');
        throw new Error('expected a refusal');
      } catch (error) {
        expect((error as DomainException).details).toEqual({
          source: 'invoice',
        });
      }
    });
  });

  it('explicitCurrencyOrNull reports null, never KES or USD', () => {
    expect(explicitCurrencyOrNull(null)).toBeNull();
    expect(explicitCurrencyOrNull('')).toBeNull();
    expect(explicitCurrencyOrNull('zar')).toBe('ZAR');
  });

  it('two unresolved currencies are never equal', () => {
    expect(sameExplicitCurrency(null, null)).toBe(false);
    expect(sameExplicitCurrency(null, 'KES')).toBe(false);
    expect(sameExplicitCurrency('kes', 'KES')).toBe(true);
    expect(sameExplicitCurrency('KES', 'USD')).toBe(false);
  });

  describe('tenant configured currency', () => {
    it('uses the configured tenant unit', async () => {
      await expect(
        resolveTenantCurrency(tenantsReader({ currency: 'rwf' }), 't-1'),
      ).resolves.toBe('RWF');
    });

    it('refuses a missing tenant row rather than assuming KES', async () => {
      await expectUnresolvedAsync(
        resolveTenantCurrency(tenantsReader(null), 't-1'),
      );
    });

    it('refuses an empty or unsupported configured unit', async () => {
      await expectUnresolvedAsync(
        resolveTenantCurrency(tenantsReader({ currency: '' }), 't-1'),
      );
      await expectUnresolvedAsync(
        resolveTenantCurrency(tenantsReader({ currency: 'QQQ' }), 't-1'),
      );
    });
  });

  describe('invoice-linked payments inherit the invoice unit only', () => {
    it('refuses an invoice with no recorded currency', () => {
      expectUnresolved(() =>
        currencyForRecordedPayment({ currency: null }, 'NGN'),
      );
    });

    it('does not borrow the tenant unit for a linked invoice', () => {
      expect(currencyForRecordedPayment({ currency: 'UGX' }, 'NGN')).toBe(
        'UGX',
      );
    });

    it('an unlinked payment uses the resolved tenant unit', () => {
      expect(currencyForRecordedPayment(null, 'TZS')).toBe('TZS');
    });
  });

  describe('reconciliation never matches an unresolved unit', () => {
    it('refuses a payment with no currency', () => {
      expectUnresolved(() => canonicalReconciliationCurrency(null));
      expectUnresolved(() => sameCurrencyWhere(undefined));
    });

    it('a KES scope no longer includes NULL-currency rows', () => {
      expect(sameCurrencyWhere('kes')).toEqual({
        currency: { equals: 'KES', mode: 'insensitive' },
      });
      expect(JSON.stringify(sameCurrencyWhere('KES'))).not.toContain('null');
      expect(exactCurrencyWhere('USD')).toEqual({
        currency: { equals: 'USD', mode: 'insensitive' },
      });
    });

    it('the SQL twin filters on the exact unit with no IS NULL branch', () => {
      const sql = sameCurrencySql('i', 'KES');
      expect(sql.sql).not.toMatch(/IS NULL/i);
      expect(sql.values).toEqual(['KES']);
      expectUnresolved(() => sameCurrencySql('i', ''));
    });

    it('a bank account with no currency is never offered', () => {
      const where = payableBankAccountWhere('t-1', 'KES');
      expect(JSON.stringify(where)).not.toContain('null');
      expect(where).toMatchObject({
        tenant_id: 't-1',
        currency: { equals: 'KES' },
      });
    });
  });

  describe('reports group by currency and never sum across units', () => {
    const group = (currency: string | null, total: number, paid: number) => ({
      status: 'pending',
      currency,
      _sum: { total_amount: total, amount_paid: paid },
      _count: { _all: 1 },
    });

    it('an unresolved bucket stays separate and blanks the scalar totals', () => {
      const fold = foldLedgerGroups([
        group('KES', 100, 0),
        group(null, 50, 0),
      ]);
      expect(fold.currency).toBeNull();
      expect(fold.mixedCurrency).toBe(true);
      expect(fold.totalExpected).toBeNull();
      expect(fold.currencyTotals).toEqual([
        expect.objectContaining({ currency: 'KES', totalExpected: '100.00' }),
        expect.objectContaining({ currency: null, totalExpected: '50.00' }),
      ]);
    });

    it('a report holding only unresolved rows reports no unit and no scalar', () => {
      const fold = foldLedgerGroups([group(null, 50, 0)]);
      expect(fold.currency).toBeNull();
      expect(fold.totalExpected).toBeNull();
    });

    it('two explicit currencies are never summed together', () => {
      const fold = foldLedgerGroups([group('KES', 100, 0), group('NGN', 7, 0)]);
      expect(fold.totalExpected).toBeNull();
      expect(fold.currencyTotals.map((t) => t.currency)).toEqual([
        'KES',
        'NGN',
      ]);
    });

    it('an empty report invents no unit', () => {
      expect(foldLedgerGroups([]).currency).toBeNull();
      expect(foldLedgerGroups([], 'GHS').currency).toBe('GHS');
    });

    it('a report row with no recorded unit says null, not KES', () => {
      const row = toReportRow({
        id: 'i',
        invoice_number: null,
        total_amount: 1,
        amount_paid: 0,
        currency: null,
        status: 'pending',
        due_date: new Date('2026-11-12T00:00:00.000Z'),
        students: null,
      });
      expect(row.currency).toBeNull();
    });
  });

  describe('documents refuse rather than guess a unit', () => {
    const amount = new Prisma.Decimal('15000');

    it('school and platform documents need the record currency', () => {
      expect(displayMoney('kes', amount)).toBe('KES 15000.00');
      expectUnresolved(() => displayMoney(null, amount));
      expectUnresolved(() => displayPlatformMoney(undefined, amount));
      expectUnresolved(() => labelMoney('', '1.00', 'payment'));
    });
  });

  describe('historical MRR names no compiled-in unit', () => {
    it('uses the single explicit currency present', () => {
      const mrr = foldHistoricalMrr([{ currency: 'USD', mrr: '10.50' }], null);
      expect(mrr).toEqual({
        mrr: '10.50',
        currency: 'USD',
        unconvertedCurrencies: [],
        unresolvedCurrencyRows: false,
      });
    });

    it('with several currencies and no named unit, sums nothing', () => {
      const mrr = foldHistoricalMrr(
        [
          { currency: 'USD', mrr: '10' },
          { currency: 'KES', mrr: '1000' },
        ],
        null,
      );
      expect(mrr.currency).toBeNull();
      expect(mrr.mrr).toBe('0.00');
      expect(mrr.unconvertedCurrencies).toEqual(['KES', 'USD']);
    });

    it('excludes and flags NULL-currency invoices instead of folding into USD', () => {
      const mrr = foldHistoricalMrr(
        [
          { currency: null, mrr: '99' },
          { currency: 'USD', mrr: '1' },
        ],
        'USD',
      );
      expect(mrr.mrr).toBe('1.00');
      expect(mrr.unresolvedCurrencyRows).toBe(true);
    });
  });
});
