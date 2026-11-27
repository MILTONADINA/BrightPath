import {
  FINANCE_COLLECTION_PENDING_CELLS,
  financeCollectionRowActivatable,
} from './finance-collection-activation.register';

import {
  FINANCE_COLLECTION_APPLICABILITY,
  financeCollectionApplicabilityDecision,
  financeCollectionPendingCriteria,
  financeCollectionRowApplicable,
} from './applicability/finance-collection-applicability.register';

/** FR-030: every feature-19 row is registered and none is activatable yet. */
describe('FR-030 finance-collection PENDING register', () => {
  it('names all 16 feature-19 requirement rows', () => {
    expect(Object.keys(FINANCE_COLLECTION_PENDING_CELLS)).toHaveLength(16);
  });

  it('blocks activation of every row while a PENDING cell remains', () => {
    expect(
      Object.keys(FINANCE_COLLECTION_PENDING_CELLS).length,
    ).toBeGreaterThan(0);
    for (const row of Object.keys(FINANCE_COLLECTION_PENDING_CELLS)) {
      expect(FINANCE_COLLECTION_PENDING_CELLS[row].length).toBeGreaterThan(0);
      expect(financeCollectionRowActivatable(row)).toBe(false);
    }
  });

  it('records the spec cells exactly for the three row shapes', () => {
    expect(FINANCE_COLLECTION_PENDING_CELLS['BP-FEE-ITEM-001']).toEqual([
      'BP_GLOBAL_AC_005',
    ]);
    expect(FINANCE_COLLECTION_PENDING_CELLS['BP-PAYMENT-CALLBACK-001']).toEqual(
      ['BP_GLOBAL_AC_005', 'BP_GLOBAL_AC_008', 'BP_GLOBAL_AC_009'],
    );
    expect(
      FINANCE_COLLECTION_PENDING_CELLS['BP-INVOICE-WAIVER-001'],
    ).toHaveLength(12);
    expect(
      FINANCE_COLLECTION_PENDING_CELLS['BP-INVOICE-WAIVER-001'],
    ).not.toContain('BP_GLOBAL_AC_013');
  });

  it('fails closed for an unknown row', () => {
    expect(financeCollectionRowActivatable('BP-UNKNOWN-001')).toBe(false);
  });
});

describe('BP-GLOBAL-AC-013 FR-030 one explicit applicability entry per global criterion and row blocks activation', () => {
  const LIST_AC005 = [
    'BP-FEE-ITEM-001',
    'BP-INVOICE-ISSUE-001',
    'BP-PAYMENT-ALLOCATE-001',
    'BP-INVOICE-CREDIT-001',
    'BP-PAYMENT-REFUND-001',
    'BP-PAYMENT-REVERSAL-001',
    'BP-PAYMENT-INITIATE-001',
    'BP-PAYMENT-DISPUTE-001',
  ];
  const LIST_PROVIDER = ['BP-PAYMENT-CALLBACK-001', 'BP-PAYMENT-RECONCILE-001'];
  const LIST_UNLISTED = [
    'BP-FEE-POLICY-DRAFT-001',
    'BP-FEE-POLICY-PUBLISH-001',
    'BP-INVOICE-WAIVER-001',
    'BP-PAYMENT-SETTLE-001',
    'BP-FINANCE-DUE-POLICY-001',
    'BP-PAYMENT-ACCESSIBLE-UX-001',
  ];
  const cells = (ns: number[]) =>
    ns.map((n) => `BP_GLOBAL_AC_${String(n).padStart(3, '0')}`);

  it('BP-GLOBAL-AC-013 FR-030 each of the 16 rows carries all 13 explicit cells, the spec PENDING set in both registers, and is refused with PENDING_CELL', () => {
    const expected: Record<string, string[]> = {};
    for (const r of LIST_AC005) expected[r] = cells([5]);
    for (const r of LIST_PROVIDER) expected[r] = cells([5, 8, 9]);
    for (const r of LIST_UNLISTED)
      expected[r] = cells([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(Object.keys(FINANCE_COLLECTION_APPLICABILITY).sort()).toEqual(
      Object.keys(expected).sort(),
    );
    expect(Object.keys(FINANCE_COLLECTION_PENDING_CELLS).sort()).toEqual(
      Object.keys(expected).sort(),
    );
    for (const [row, pending] of Object.entries(expected)) {
      const entry = FINANCE_COLLECTION_APPLICABILITY[row];
      expect(Object.keys(entry.cells)).toHaveLength(13);
      expect(
        Object.values(entry.cells).every(
          (v) => v === 'APPLIES' || v === 'PENDING',
        ),
      ).toBe(true);
      // 013 is the criterion this row discharges: it always APPLIES.
      expect(entry.cells.BP_GLOBAL_AC_013).toBe('APPLIES');
      expect(financeCollectionPendingCriteria(row)).toEqual(pending);
      expect([...FINANCE_COLLECTION_PENDING_CELLS[row]]).toEqual(pending);
      expect(financeCollectionApplicabilityDecision(row)).toEqual({
        activatable: false,
        refusal: 'PENDING_CELL',
        pendingCells: pending,
      });
      expect(financeCollectionRowApplicable(row)).toBe(false);
    }
  });

  it('BP-GLOBAL-AC-013 FR-030 the two registers disagreeing or an unknown row never activate and are named distinctly', () => {
    expect(
      financeCollectionApplicabilityDecision('BP-NOT-A-ROW-001'),
    ).toMatchObject({
      activatable: false,
      refusal: 'UNKNOWN_ROW',
    });
    // The control prerequisites are never operations: still refused, not unknown.
    expect(
      financeCollectionApplicabilityDecision('BP-PAYMENT-ACCESSIBLE-UX-001')
        .refusal,
    ).toBe('PENDING_CELL');
    // A register that drops its PENDING cell while the applicability table
    // still carries it is a disagreement, not a pass.
    jest.isolateModules(() => {
      jest.doMock('./finance-collection-activation.register', () => ({
        FINANCE_COLLECTION_PENDING_CELLS: { 'BP-FEE-ITEM-001': [] },
        financeCollectionRowActivatable: () => true,
      }));

      const isolated = require('./applicability/finance-collection-applicability.register');
      expect(
        isolated.financeCollectionApplicabilityDecision('BP-FEE-ITEM-001'),
      ).toMatchObject({
        activatable: false,
        refusal: 'REGISTERS_DISAGREE',
      });
    });
    jest.dontMock('./finance-collection-activation.register');
    expect(
      financeCollectionApplicabilityDecision('BP-FEE-ITEM-001').refusal,
    ).toBe('PENDING_CELL');
  });
});
