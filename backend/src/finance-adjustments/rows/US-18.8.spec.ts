import {
  FINANCE_ACCEPTANCE_MATRIX,
  matrixComplete,
} from '../finance-acceptance-matrix';

describe('US-18.8 prove finance with competing effects and real red/green mutations', () => {
  it('labels mock evidence and never treats it as complete', () => {
    expect(
      FINANCE_ACCEPTANCE_MATRIX.every(
        (b) => b.evidenceKind !== 'REAL_POSTGRES' || b.receipt !== null,
      ),
    ).toBe(true);
    expect(
      FINANCE_ACCEPTANCE_MATRIX.filter((b) => b.mutation === 'PENDING').length,
    ).toBeGreaterThan(0);
    expect(matrixComplete()).toBe(false);
  });

  it('BP-FINANCE-VERIFICATION-001 US-18.8 NOT_PROVEN (fixer reported unproven): the matrix covers each competing-effect and boundary family, is incomplete today, and one unproven boundary blocks completion', () => {
    const byId = (id: string) =>
      FINANCE_ACCEPTANCE_MATRIX.find((b) => b.id === id)!;
    expect(byId('FAM-01').boundary).toContain('duplicate');
    expect(byId('FAM-02').boundary).toContain('wrong scope');
    expect(byId('FAM-03').boundary).toContain('callback forgery');
    expect(byId('FAM-04').boundary).toContain('race');
    expect(byId('FAM-05').boundary).toContain('paging');
    expect(byId('FAM-06').boundary).toContain('revocation');
    expect(matrixComplete()).toBe(false);
    const all = FINANCE_ACCEPTANCE_MATRIX.map((b) => ({
      ...b,
      mutation: 'RECORDED' as const,
      receipt: 'r',
    }));
    expect(matrixComplete(all)).toBe(true);
    expect(
      matrixComplete(
        all.map((b) => (b.id === 'FAM-04' ? { ...b, receipt: null } : b)),
      ),
    ).toBe(false);
  });
});
