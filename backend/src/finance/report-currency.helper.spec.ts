import {
  foldLedgerGroups,
  toReportRow,
  LedgerGroup,
} from './report-currency.helper';
import { Prisma } from '@prisma/client';

const g = (
  status: string | null,
  currency: string | null,
  total: number,
  paid: number,
  count = 1,
): LedgerGroup => ({
  status,
  currency,
  _sum: { total_amount: total, amount_paid: paid },
  _count: { _all: count },
});

describe('foldLedgerGroups', () => {
  it('reports the ledger currency the invoices are actually in', () => {
    const f = foldLedgerGroups([g('paid', 'KES', 250000, 250000)]);
    expect(f.currency).toBe('KES');
    expect(f.mixedCurrency).toBe(false);
  });

  // The whole point of the fix: the report used to send amounts with NO
  // currency, so the portal formatted a KES ledger as USD.
  // FR-009: NULL is unresolved — its own bucket, never folded into KES.
  it('keeps a NULL currency as its own unresolved bucket, never KES', () => {
    const f = foldLedgerGroups([
      g('paid', null, 100, 100),
      g('pending', 'KES', 100, 0),
    ]);
    expect(f.currency).toBeNull();
    expect(f.mixedCurrency).toBe(true);
    expect(f.totalExpected).toBeNull();
    expect(f.currencyTotals.map((t) => t.currency)).toEqual(['KES', null]);
  });

  // A NULL currency alongside a NON-default one is the only case that can tell
  // "fold NULL into the default" apart from "skip NULL": with NULL+KES both
  // behaviours yield KES. Here the NULL rows ARE KES invoices (that is what the
  // column default means), so the term genuinely spans two currencies — and
  // skipping NULL would instead report the whole term as USD and format the
  // KES-denominated rows with a dollar sign.
  it('a NULL-currency row alongside USD makes the term mixed, not USD', () => {
    const f = foldLedgerGroups([
      g('paid', null, 1000, 1000),
      g('pending', 'USD', 10, 0),
    ]);
    expect(f.mixedCurrency).toBe(true);
    expect(f.currency).not.toBe('USD');
    expect(f.currency).toBeNull();
  });

  it('flags a term whose invoices span two currencies', () => {
    const f = foldLedgerGroups([
      g('paid', 'KES', 1000, 1000),
      g('pending', 'USD', 10, 0),
    ]);
    expect(f.mixedCurrency).toBe(true);
  });

  it('reports no currency for an empty term when none is configured', () => {
    const f = foldLedgerGroups([]);
    expect(f.currency).toBeNull();
    expect(f.mixedCurrency).toBe(false);
    expect(f.collectionRate).toBe('0.0');
  });

  it('uses the caller-resolved tenant currency for an empty term', () => {
    expect(foldLedgerGroups([], 'NGN').currency).toBe('NGN');
  });

  it('still folds the status totals it replaced', () => {
    const f = foldLedgerGroups([
      g('paid', 'KES', 300, 300, 3),
      g('overdue', 'KES', 200, 50, 2),
      g('pending', 'KES', 500, 0, 5),
    ]);
    expect(f.totalExpected).toBe('1000.00');
    expect(f.totalCollected).toBe('350.00');
    expect(f.paidCount).toBe(3);
    expect(f.overdueCount).toBe(2);
    expect(f.pendingCount).toBe(5);
  });

  // The endpoint never sent collectionRate, so the card rendered "undefined%"
  // and the Excel export wrote the literal string "undefined%".
  it('computes collectionRate instead of leaving it undefined', () => {
    const f = foldLedgerGroups([g('paid', 'KES', 1000, 350)]);
    expect(f.collectionRate).toBe('35.0');
  });

  it('does not emit NaN% when nothing was billed', () => {
    const f = foldLedgerGroups([g('pending', 'KES', 0, 0)]);
    expect(f.collectionRate).toBe('0.0');
    expect(Number.isNaN(Number(f.collectionRate))).toBe(false);
  });
});

describe('toReportRow', () => {
  const inv = {
    id: 'inv-1',
    invoice_number: 'INV-001',
    total_amount: 1000,
    amount_paid: 250,
    status: 'partial',
    due_date: new Date('2026-07-26T00:00:00.000Z'),
    students: {
      first_name: 'Amina',
      last_name: 'Otieno',
      admission_number: 'ADM-9',
    },
  };

  // due_date was never selected, so the portal's overdue fallback was dead and
  // every Due Date cell in the export printed "N/A".
  it('emits due_date as a calendar day, not an instant', () => {
    expect(toReportRow(inv).due_date).toBe('2026-07-26');
  });

  it('sends amount_paid — the key the portal reads', () => {
    const row = toReportRow(inv);
    expect(row.amount_paid).toBe('250.00');
    // The portal's Outstanding is total - amount_paid; when this key was
    // missing the export overstated every row by the amount already paid.
    expect(
      new Prisma.Decimal(row.total_amount).minus(row.amount_paid).toFixed(2),
    ).toBe('750.00');
  });

  it('sends a flat student_name rather than a nested profiles object', () => {
    expect(toReportRow(inv).student_name).toBe('Amina Otieno');
    expect(toReportRow(inv).admission_number).toBe('ADM-9');
  });

  it('survives an invoice with no student relation', () => {
    const row = toReportRow({ ...inv, students: null });
    expect(row.student_name).toBe('');
    expect(row.admission_number).toBe('');
  });
});
