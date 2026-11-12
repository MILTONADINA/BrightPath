import {
  FINANCE_COLLECTION_PENDING_CELLS,
  financeCollectionRowActivatable,
} from './finance-collection-activation.register';

/** FR-030: every feature-19 row is registered and none is activatable yet. */
describe('FR-030 finance-collection PENDING register', () => {
  it('names all 16 feature-19 requirement rows', () => {
    expect(Object.keys(FINANCE_COLLECTION_PENDING_CELLS)).toHaveLength(16);
  });

  it('blocks activation of every row while a PENDING cell remains', () => {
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
