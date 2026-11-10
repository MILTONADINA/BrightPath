import { FINANCE_ACCEPTANCE_MATRIX, matrixComplete } from '../finance-acceptance-matrix';

describe('US-18.8 prove finance with competing effects and real red/green mutations', () => {
  it('labels mock evidence and never treats it as complete', () => {
    expect(FINANCE_ACCEPTANCE_MATRIX.every((b) => b.evidenceKind !== 'REAL_POSTGRES' || b.receipt !== null)).toBe(true);
    expect(FINANCE_ACCEPTANCE_MATRIX.filter((b) => b.mutation === 'PENDING').length).toBeGreaterThan(0);
    expect(matrixComplete()).toBe(false);
  });
});
