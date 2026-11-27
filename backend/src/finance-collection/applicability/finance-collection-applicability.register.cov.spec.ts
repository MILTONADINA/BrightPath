type Reg = typeof import('./finance-collection-applicability.register');

/** Loads the register against a controlled activation register (isolated module graph). */
function load(
  pending: Record<string, string[] | undefined>,
  activatable = (id: string) => pending[id]?.length === 0,
): Reg {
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
    const decision = reg.financeCollectionApplicabilityDecision(
      'BP-PAYMENT-SETTLE-001',
    );
    expect(decision).toMatchObject({
      activatable: false,
      refusal: 'UNKNOWN_ROW',
      pendingCells: [],
    });
  });

  it('refuses when the two registers disagree about the PENDING set (length or content)', () => {
    const lengthDiffers = load({ 'BP-FEE-ITEM-001': [] });
    expect(
      lengthDiffers.financeCollectionApplicabilityDecision('BP-FEE-ITEM-001'),
    ).toEqual({
      activatable: false,
      refusal: 'REGISTERS_DISAGREE',
      pendingCells: ['BP_GLOBAL_AC_005'],
    });
    const contentDiffers = load({ 'BP-FEE-ITEM-001': ['BP_GLOBAL_AC_006'] });
    expect(
      contentDiffers.financeCollectionApplicabilityDecision('BP-FEE-ITEM-001')
        .refusal,
    ).toBe('REGISTERS_DISAGREE');
    expect(
      contentDiffers.financeCollectionRowApplicable('BP-FEE-ITEM-001'),
    ).toBe(false);
  });

  it('reports PENDING_CELL once the registers agree and never activates a pending row', () => {
    const reg = load({ 'BP-FEE-ITEM-001': ['BP_GLOBAL_AC_005'] });
    expect(
      reg.financeCollectionApplicabilityDecision('BP-FEE-ITEM-001'),
    ).toEqual({
      activatable: false,
      refusal: 'PENDING_CELL',
      pendingCells: ['BP_GLOBAL_AC_005'],
    });
    expect(reg.financeCollectionRowApplicable('BP-FEE-ITEM-001')).toBe(false);
    expect(reg.financeCollectionRowApplicable('unknown')).toBe(false);
    expect(reg.financeCollectionPendingCriteria('unknown')).toEqual([]);
  });
});

describe('financeCollectionApplicabilityDecision completeness and activation', () => {
  const ID = 'BP-FEE-ITEM-001';
  // The register freezes its rows; load a copy with freezing disabled so a
  // malformed table can be simulated without touching the real module graph.
  const loadMutable = (
    pending: Record<string, string[] | undefined>,
    activatable?: (id: string) => boolean,
  ): Reg => {
    const spy = jest
      .spyOn(Object, 'freeze')
      .mockImplementation((value) => value);
    try {
      return load(pending, activatable);
    } finally {
      spy.mockRestore();
    }
  };
  const cellsOf = (reg: Reg) =>
    reg.FINANCE_COLLECTION_APPLICABILITY[ID].cells as unknown as Record<
      string,
      string
    >;

  it('refuses a row that does not carry exactly one value for every criterion', () => {
    const reg = loadMutable({ [ID]: ['BP_GLOBAL_AC_005'] });
    const cells = cellsOf(reg);
    delete cells.BP_GLOBAL_AC_001;
    expect(reg.financeCollectionApplicabilityDecision(ID)).toEqual({
      activatable: false,
      refusal: 'INCOMPLETE_ROW',
      pendingCells: ['BP_GLOBAL_AC_005'],
    });
  });

  it('refuses a row whose cell holds a value other than APPLIES or PENDING', () => {
    const reg = loadMutable({ [ID]: ['BP_GLOBAL_AC_005'] });
    cellsOf(reg).BP_GLOBAL_AC_002 = 'MAYBE';
    expect(reg.financeCollectionApplicabilityDecision(ID).refusal).toBe(
      'INCOMPLETE_ROW',
    );
    expect(reg.financeCollectionRowApplicable(ID)).toBe(false);
  });

  it('refuses when the register is complete with no pending cell but the activation register still withholds the row', () => {
    const reg = loadMutable({ [ID]: [] }, () => false);
    cellsOf(reg).BP_GLOBAL_AC_005 = 'APPLIES';
    expect(reg.financeCollectionApplicabilityDecision(ID)).toEqual({
      activatable: false,
      refusal: 'ACTIVATION_REGISTER_PENDING',
      pendingCells: [],
    });
  });

  it('activates only a complete row with no pending cell that both registers admit', () => {
    const reg = loadMutable({ [ID]: [] }, () => true);
    cellsOf(reg).BP_GLOBAL_AC_005 = 'APPLIES';
    expect(reg.financeCollectionApplicabilityDecision(ID)).toEqual({
      activatable: true,
      refusal: null,
      pendingCells: [],
    });
    expect(reg.financeCollectionRowApplicable(ID)).toBe(true);
  });
});
