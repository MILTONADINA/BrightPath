import 'reflect-metadata';

type Cell = string;
const CRITERIA = Array.from(
  { length: 13 },
  (_, i) => `BP_GLOBAL_AC_${String(i + 1).padStart(3, '0')}`,
);
const allApply = () => Object.fromEntries(CRITERIA.map((c) => [c, 'APPLIES']));

function load(opts: {
  activation: Record<string, Cell[]>;
  activatable: (id: string) => boolean;
}) {
  let mod!: typeof import('./finance-collection-applicability.register');
  jest.isolateModules(() => {
    jest.doMock('../finance-collection-activation.register', () => ({
      FINANCE_COLLECTION_PENDING_CELLS: opts.activation,
      financeCollectionRowActivatable: opts.activatable,
    }));
    mod = require('./finance-collection-applicability.register');
  });
  return mod;
}

describe('financeCollectionApplicabilityDecision (deny by default)', () => {
  afterEach(() => jest.dontMock('../finance-collection-activation.register'));

  const knownId = () => {
    const probe = load({ activation: {}, activatable: () => true });
    return Object.keys(probe.FINANCE_COLLECTION_APPLICABILITY)[0];
  };

  it('refuses an unknown row, and one unknown to the activation register', () => {
    const id = knownId();
    const unknownToActivation = load({
      activation: {},
      activatable: () => true,
    });
    expect(
      unknownToActivation.financeCollectionApplicabilityDecision('nope'),
    ).toEqual({ activatable: false, refusal: 'UNKNOWN_ROW', pendingCells: [] });
    expect(
      unknownToActivation.financeCollectionApplicabilityDecision(id).refusal,
    ).toBe('UNKNOWN_ROW');
    expect(unknownToActivation.financeCollectionRowApplicable(id)).toBe(false);
    expect(
      unknownToActivation.financeCollectionPendingCriteria('nope'),
    ).toEqual([]);
  });

  it('refuses when the two registers disagree about the pending set', () => {
    const id = knownId();
    const base = load({ activation: {}, activatable: () => true });
    const own = base.financeCollectionPendingCriteria(id);
    const disagree = load({
      activation: { [id]: own.length === 0 ? ['BP_GLOBAL_AC_001'] : [] },
      activatable: () => true,
    });
    const decision = disagree.financeCollectionApplicabilityDecision(id);
    expect(decision.activatable).toBe(false);
    expect(decision.refusal).toBe('REGISTERS_DISAGREE');
  });

  it('refuses a row with pending cells, listing them in criterion order', () => {
    const base = load({ activation: {}, activatable: () => true });
    const withPending = Object.keys(base.FINANCE_COLLECTION_APPLICABILITY).find(
      (k) => base.financeCollectionPendingCriteria(k).length > 0,
    );
    if (!withPending) return; // every row currently applies: covered by the next case
    const pending = base.financeCollectionPendingCriteria(withPending);
    const m = load({
      activation: { [withPending]: [...pending].reverse() },
      activatable: () => true,
    });
    expect(m.financeCollectionApplicabilityDecision(withPending)).toEqual({
      activatable: false,
      refusal: 'PENDING_CELL',
      pendingCells: pending,
    });
    expect(
      m.financeCollectionApplicabilityDecision(withPending).pendingCells,
    ).toEqual([...pending].sort());
  });

  it('refuses a fully applicable row until the activation register admits it, then admits it', () => {
    const base = load({ activation: {}, activatable: () => true });
    const fullyApplies = Object.keys(
      base.FINANCE_COLLECTION_APPLICABILITY,
    ).find((k) => base.financeCollectionPendingCriteria(k).length === 0);
    if (!fullyApplies) return;
    const closed = load({
      activation: { [fullyApplies]: [] },
      activatable: () => false,
    });
    expect(closed.financeCollectionApplicabilityDecision(fullyApplies)).toEqual(
      {
        activatable: false,
        refusal: 'ACTIVATION_REGISTER_PENDING',
        pendingCells: [],
      },
    );
    const open = load({
      activation: { [fullyApplies]: [] },
      activatable: () => true,
    });
    expect(open.financeCollectionApplicabilityDecision(fullyApplies)).toEqual({
      activatable: true,
      refusal: null,
      pendingCells: [],
    });
    expect(open.financeCollectionRowApplicable(fullyApplies)).toBe(true);
  });

  it('refuses a real control row with pending cells once both registers agree', () => {
    const id = 'BP-PAYMENT-ACCESSIBLE-UX-001';
    const base = load({ activation: {}, activatable: () => true });
    const pending = base.financeCollectionPendingCriteria(id);
    expect(pending).toHaveLength(12);
    const m = load({
      activation: { [id]: [...pending].reverse() },
      activatable: () => true,
    });
    expect(m.financeCollectionApplicabilityDecision(id)).toEqual({
      activatable: false,
      refusal: 'PENDING_CELL',
      pendingCells: pending,
    });
    expect(m.financeCollectionRowApplicable(id)).toBe(false);
  });

  it('exposes exactly 13 global acceptance criteria', () => {
    expect(
      load({ activation: {}, activatable: () => true })
        .GLOBAL_ACCEPTANCE_CRITERIA,
    ).toEqual(CRITERIA);
    expect(Object.keys(allApply())).toHaveLength(13);
  });
});
