import {
  FINANCE_ADJUSTMENTS_OPERATIONS,
  isFinanceAdjustmentsOperationAdmitted,
  type FinanceAdjustmentsOperation,
} from '../finance-adjustments.catalogue';
import { FINANCE_ADJUSTMENTS_CAPABILITIES } from '../../common/capabilities/finance-adjustments.capabilities';

describe('FR-008 one applicability entry per global criterion; PENDING blocks activation', () => {
  it('every operation carries exactly 13 BP-GLOBAL-AC cells', () => {
    expect(Array.from(FINANCE_ADJUSTMENTS_OPERATIONS).length).toBeGreaterThan(
      0,
    );
    for (const op of FINANCE_ADJUSTMENTS_OPERATIONS)
      expect(op.globalAc).toHaveLength(13);
  });

  it('operation ids are unique and capabilities come from the backend vocabulary', () => {
    const ids = FINANCE_ADJUSTMENTS_OPERATIONS.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const op of FINANCE_ADJUSTMENTS_OPERATIONS) {
      expect(FINANCE_ADJUSTMENTS_CAPABILITIES).toContain(op.capability);
    }
  });

  it('a PENDING cell blocks activation even if release were ENABLED', () => {
    const op = FINANCE_ADJUSTMENTS_OPERATIONS[0];
    const enabled: FinanceAdjustmentsOperation = { ...op, release: 'ENABLED' };
    expect(enabled.globalAc).toContain('PENDING');
    expect(isFinanceAdjustmentsOperationAdmitted(enabled, true)).toBe(false);
    const allApplies: FinanceAdjustmentsOperation = {
      ...enabled,
      globalAc: enabled.globalAc.map(() => 'APPLIES'),
    };
    expect(isFinanceAdjustmentsOperationAdmitted(allApplies, true)).toBe(true);
  });

  it('control and plan rows keep 001..012 PENDING', () => {
    const plan = FINANCE_ADJUSTMENTS_OPERATIONS.find(
      (o) => o.row === 'BP-FINANCE-PAYMENT-PLAN-001',
    );
    expect(plan?.globalAc.slice(0, 12).every((c) => c === 'PENDING')).toBe(
      true,
    );
    expect(plan?.globalAc[12]).toBe('APPLIES');
  });
});
