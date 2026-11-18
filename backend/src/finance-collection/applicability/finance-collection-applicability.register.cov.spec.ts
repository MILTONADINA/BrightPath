type Reg = typeof import('./finance-collection-applicability.register');

/** Loads the register against a controlled activation register (isolated module graph). */
function load(pending: Record<string, string[] | undefined>, activatable = (id: string) => pending[id]?.length === 0): Reg {
  let mod!: Reg;
  jest.isolateModules(() => {
    jest.doMock('../finance-collection-activation.register', () => ({
      FINANCE_COLLECTION_PENDING_CELLS: pending,
      financeCollectionRowActivatable: activatable,
    }));
    mod = require('./finance-collection-applicability.register');
  });
  return mod;
}

afterEach(() => jest.dontMock('../finance-collection-activation.register'));

describe('financeCollectionApplicabilityDecision register agreement', () => {
  it('refuses an unknown row and a row unknown to the activation register', () => {
    const reg = load({ 'BP-FEE-ITEM-001': ['BP_GLOBAL_AC_005'] });
    expect(reg.financeCollectionApplicabilityDecision('NOPE')).toEqual({
      activatable: false,
      refusal: 'UNKNOWN_ROW',
      pendingCells: [],
    });
    const decision = reg.financeCollectionApplicabilityDecision('BP-PAYMENT-SETTLE-001');
    expect(decision).toMatchObject({ activatable: false, refusal: 'UNKNOWN_ROW', pendingCells: [] });
  });

  it('refuses when the two registers disagree about the PENDING set (length or content)', () => {
    const lengthDiffers = load({ 'BP-FEE-ITEM-001': [] });
    expect(lengthDiffers.financeCollectionApplicabilityDecision('BP-FEE-ITEM-001')).toEqual({
      activatable: false,
      refusal: 'REGISTERS_DISAGREE',
      pendingCells: ['BP_GLOBAL_AC_005'],
    });
    const contentDiffers = load({ 'BP-FEE-ITEM-001': ['BP_GLOBAL_AC_006'] });
    expect(contentDiffers.financeCollectionApplicabilityDecision('BP-FEE-ITEM-001').refusal).toBe(
      'REGISTERS_DISAGREE',
    );
    expect(contentDiffers.financeCollectionRowApplicable('BP-FEE-ITEM-001')).toBe(false);
  });

  it('reports PENDING_CELL once the registers agree and never activates a pending row', () => {
    const reg = load({ 'BP-FEE-ITEM-001': ['BP_GLOBAL_AC_005'] });
    expect(reg.financeCollectionApplicabilityDecision('BP-FEE-ITEM-001')).toEqual({
      activatable: false,
      refusal: 'PENDING_CELL',
      pendingCells: ['BP_GLOBAL_AC_005'],
    });
    expect(reg.financeCollectionRowApplicable('BP-FEE-ITEM-001')).toBe(false);
    expect(reg.financeCollectionRowApplicable('unknown')).toBe(false);
    expect(reg.financeCollectionPendingCriteria('unknown')).toEqual([]);
  });
});
