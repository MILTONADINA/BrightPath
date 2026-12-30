import {
  accountingExportAdmissible,
  ACCOUNTING_EXPORT_CONTRACTS,
} from '../finance-controls.contract';
import { FINANCE_ADJUSTMENTS_OPERATIONS } from '../finance-adjustments.catalogue';

describe('FR-023 accounting/tax export needs its own semantic authority', () => {
  it('no contract is admitted and no accounting export operation exists', () => {
    expect(ACCOUNTING_EXPORT_CONTRACTS).toHaveLength(0);
    expect(accountingExportAdmissible()).toBe(false);
    expect(
      FINANCE_ADJUSTMENTS_OPERATIONS.some((o) => /accounting|tax/.test(o.id)),
    ).toBe(false);
  });

  it('an unapproved or incomplete contract is not admissible', () => {
    const c = {
      jurisdiction: 'XX',
      version: '1',
      debit_credit_mapping_ref: 'm',
      target_acknowledgement_ref: 'a',
      approved: false,
    };
    expect(accountingExportAdmissible([c])).toBe(false);
    expect(
      accountingExportAdmissible([
        { ...c, approved: true, target_acknowledgement_ref: '' },
      ]),
    ).toBe(false);
    expect(accountingExportAdmissible([{ ...c, approved: true }])).toBe(true);
  });
});
